"use server";

import { z } from "zod";
import { clientName, optionalPhone } from "@/lib/agenda/booking";
import { addDays, dayMonth, isDay, today, weekStart } from "@/lib/salon/dates";
import { ensureDay, fillMissingBcv, getWeekPayroll } from "@/lib/salon/data";
import { cents } from "@/lib/salon/money";
import { mutate, notFound } from "@/lib/salon/mutate";
import { fetchBcvRates } from "@/lib/salon/rates";
import { METHOD_KEYS, METHODS } from "@/lib/salon/types";
import { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const uuid = z.string().uuid();
const amount = z.number({ message: "Escribe un monto válido" }).positive("El monto debe ser mayor a cero").max(9_999_999_999).transform(cents);
const method = z.enum(METHOD_KEYS);
const text = (max: number) => z.string().trim().min(1, "Falta la descripción").max(max);
const day = z.string().refine(isDay, "Fecha inválida").refine((d) => d <= today(), "La fecha no puede ser futura");
const week = z.string().refine((d) => isDay(d) && weekStart(d) === d, "Semana inválida");

const deleteFrom = async (table: "salon_expenses" | "salon_advances", id: unknown) =>
  mutate(uuid, id, async (supabase, rowId) => {
    const { error, count } = await supabase.from(table).delete({ count: "exact" }).eq("id", rowId);
    return error ? { error } : count ? undefined : notFound;
  });

const rateSchema = z.object({ day, kind: z.enum(["USD", "EUR"]), rate: z.number({ message: "Escribe una tasa válida" }).positive("La tasa debe ser mayor a cero").max(9_999_999), custom: z.boolean() });

export async function saveRate(input: z.input<typeof rateSchema>) {
  return mutate(rateSchema, input, async (supabase, data) => {
    const bcv = await fetchBcvRates(data.day);
    if (!data.custom) await fillMissingBcv(supabase);
    return supabase.rpc("salon_set_rate", {
      p_day: data.day,
      p_kind: data.kind,
      p_rate: data.rate,
      p_custom: data.custom,
      p_bcv_usd: bcv?.usd ?? null,
      p_bcv_eur: bcv?.eur ?? null,
    });
  });
}

const pickedClient = z.object({ name: clientName, phone: z.string().nullable().transform((p) => (p ? `+${p}` : "")).pipe(optionalPhone) }).nullable();

const visitSchema = z.object({
  id: uuid.nullable(),
  day,
  description: text(160),
  client: pickedClient,
  is_credit: z.boolean(),
  charges: z.array(z.object({ line_id: uuid, method, amount })).max(40),
}).refine((v) => !v.is_credit || v.charges.length > 0, "Escribe cuánto queda debiendo");

export async function saveVisit(input: z.input<typeof visitSchema>) {
  return mutate(visitSchema, input, async (supabase, data) => {
    await ensureDay(supabase, data.day);
    return supabase.rpc("salon_save_visit", { p_id: data.id, p_day: data.day, p_description: data.description, p_charges: data.charges, p_is_credit: data.is_credit, p_client_name: data.client?.name ?? null, p_client_phone: data.client?.phone ?? null });
  });
}

const linkSchema = z.object({ id: uuid, client: pickedClient });

export async function linkVisitClient(input: z.input<typeof linkSchema>) {
  return mutate(linkSchema, input, async (supabase, { id, client }) => {
    const { error, count } = await supabase.from("salon_visits").update({ client_name: client?.name ?? null, client_phone: client?.phone ?? null }, { count: "exact" }).eq("id", id);
    return error ? { error } : count ? undefined : notFound;
  });
}

export async function deleteVisit(id: string) {
  return mutate(uuid, id, async (supabase, rowId) => {
    const { error, count } = await supabase.from("salon_visits").delete({ count: "exact" }).eq("id", rowId).is("settled_on", null);
    return error ? { error } : count ? undefined : notFound;
  });
}

const settleSchema = z.object({ id: uuid, day, method, amount });

export async function settleVisit(input: z.input<typeof settleSchema>) {
  return mutate(settleSchema, input, async (supabase, data) => {
    const visit = await supabase.from("salon_visits").select("day").eq("id", data.id).maybeSingle();
    if (visit.error) return visit;
    if (!visit.data) return notFound;
    if (data.day < visit.data.day) throw new Error("La fecha de pago no puede ser anterior al servicio.");
    await ensureDay(supabase, data.day);
    const { error, count } = await supabase
      .from("salon_visits")
      .update({ settled_on: data.day, settled_method: data.method, settled_amount: data.amount }, { count: "exact" })
      .eq("id", data.id)
      .eq("is_credit", true)
      .is("settled_on", null);
    return error ? { error } : count ? undefined : notFound;
  });
}

export async function unsettleVisit(id: string) {
  return mutate(uuid, id, async (supabase, rowId) => {
    const { error, count } = await supabase
      .from("salon_visits")
      .update({ settled_on: null, settled_method: null, settled_amount: null }, { count: "exact" })
      .eq("id", rowId);
    return error ? { error } : count ? undefined : notFound;
  });
}

const expenseSchema = z.object({ id: uuid.nullable(), day, description: text(160), method, amount });

export async function saveExpense(input: z.input<typeof expenseSchema>) {
  return mutate(expenseSchema, input, async (supabase, { id, ...data }) => {
    await ensureDay(supabase, data.day);
    if (!id) return supabase.from("salon_expenses").insert(data);
    const { error, count } = await supabase.from("salon_expenses").update(data, { count: "exact" }).eq("id", id);
    return error ? { error } : count ? undefined : notFound;
  });
}

export async function deleteExpense(id: string) {
  return deleteFrom("salon_expenses", id);
}

const counted = z.number({ message: "Escribe un monto válido" }).min(0).max(9_999_999_999).transform(cents).nullable();
const countSchema = z.object({ day, usd: counted, ves: counted });

export async function saveCashCount(input: z.input<typeof countSchema>) {
  return mutate(countSchema, input, async (supabase, data) => {
    await ensureDay(supabase, data.day);
    return supabase.from("salon_days").update({ counted_usd: data.usd, counted_ves: data.ves }).eq("day", data.day);
  });
}

const advanceSchema = z.object({ day, worker_id: uuid, note: z.string().trim().max(160).transform((v) => v || null), method, amount });

export async function saveAdvance(input: z.input<typeof advanceSchema>) {
  return mutate(advanceSchema, input, async (supabase, data) => {
    await ensureDay(supabase, data.day);
    return supabase.from("salon_advances").insert(data);
  });
}

export async function deleteAdvance(id: string) {
  return deleteFrom("salon_advances", id);
}

const closeSchema = z.object({
  week,
  through: day,
  paidOn: day,
  withdrawCash: z.boolean(),
  payments: z.array(z.object({ worker_id: uuid, method, expectedNet: z.number() })).min(1, "No hay empleadas para pagar"),
});

async function findOpenWeekBefore(supabase: Client, currentWeek: string): Promise<string | null> {
  const lastClosed = await supabase.from("salon_payroll").select("paid_through").lt("week_start", currentWeek).order("paid_through", { ascending: false }).limit(1).maybeSingle();
  if (lastClosed.error) throw new Error(lastClosed.error.message);
  const from = lastClosed.data ? addDays(lastClosed.data.paid_through, 1) : "2000-01-01";
  const pending = await Promise.all(
    (["salon_visits", "salon_advances"] as const).map((table) =>
      supabase.from(table).select("day").gte("day", from).lt("day", currentWeek).order("day").limit(1).maybeSingle()
    )
  );
  const failed = pending.find((p) => p.error)?.error;
  if (failed) throw new Error(failed.message);
  const days = pending.flatMap((p) => (p.data ? [p.data.day as string] : [])).sort();
  return days[0] ? weekStart(days[0]) : null;
}

export async function closeWeek(input: z.input<typeof closeSchema>) {
  return mutate(closeSchema, input, async (supabase, data) => {
    if (weekStart(data.through) !== data.week) throw new Error("El último día a pagar no es de esta semana.");
    if (data.paidOn < data.week) throw new Error("La fecha de pago no puede ser anterior a la semana.");
    const openWeek = await findOpenWeekBefore(supabase, data.week);
    if (openWeek) throw new Error(`Primero cierra la semana del ${dayMonth(openWeek)}: tiene movimientos sin cerrar.`);

    const payroll = await getWeekPayroll(supabase, data.week, data.through);
    if (payroll.open?.through !== data.through) throw new Error("Esos días ya están cerrados. Actualiza la página.");
    const payable = payroll.open.rows;
    const payments = new Map(data.payments.map((p) => [p.worker_id, p]));
    const changed = payable.length !== payments.size || payable.some((row) => payments.get(row.worker_id)?.expectedNet !== row.net_usd);
    if (changed) throw new Error("Los montos cambiaron desde que abriste la página. Actualízala y revisa antes de cerrar.");

    const { rate } = await ensureDay(supabase, data.paidOn);
    return supabase.rpc("salon_close_payroll", {
      p_withdraw_cash: data.withdrawCash,
      p_rows: payable.map((row) => {
        const payMethod = payments.get(row.worker_id)!.method;
        const due = Math.max(0, row.net_usd);
        return {
          ...row,
          week_start: data.week,
          paid_through: data.through,
          paid_on: data.paidOn,
          pay_method: payMethod,
          paid_amount: METHODS[payMethod].currency === "USD" ? due : cents(due * rate),
        };
      }),
    });
  });
}

export async function reopenPayroll(input: string) {
  return mutate(z.string().refine(isDay, "Fecha inválida"), input, async (supabase, data) => {
    const later = await supabase.from("salon_payroll").select("paid_through").gt("paid_through", data).limit(1).maybeSingle();
    if (later.error) return later;
    if (later.data) throw new Error("Hay un cierre posterior. Reabre primero el más reciente.");
    const { error, count } = await supabase.from("salon_payroll").delete({ count: "exact" }).eq("paid_through", data);
    return error ? { error } : count ? undefined : notFound;
  });
}

const workerSchema = z.object({ id: uuid.nullable(), name: text(60), phone: optionalPhone, is_owner: z.boolean(), active: z.boolean() });

export async function saveWorker(input: z.input<typeof workerSchema>) {
  return mutate(workerSchema, input, async (supabase, { id, ...data }) => {
    if (id) return supabase.from("salon_workers").update(data).eq("id", id);
    const { count } = await supabase.from("salon_workers").select("id", { count: "exact", head: true });
    return supabase.from("salon_workers").insert({ ...data, sort_order: count ?? 0 });
  });
}

const orderSchema = z.array(uuid).min(1).max(200).refine((ids) => new Set(ids).size === ids.length, "Orden inválido");

export async function saveWorkerOrder(input: z.input<typeof orderSchema>) {
  return mutate(orderSchema, input, async (supabase, ids) => {
    const results = await Promise.all(ids.map((id, i) => supabase.from("salon_workers").update({ sort_order: i }).eq("id", id)));
    return results.find((r) => r.error);
  });
}

const lineSchema = z.object({
  id: uuid.nullable(),
  worker_id: uuid,
  label: text(40),
  commission_pct: z.number({ message: "Escribe un porcentaje válido" }).min(0).max(100, "El porcentaje va de 0 a 100"),
  active: z.boolean(),
});

export async function saveLine(input: z.input<typeof lineSchema>) {
  return mutate(lineSchema, input, async (supabase, { id, ...data }) => {
    if (id) return supabase.from("salon_lines").update(data).eq("id", id);
    const { count } = await supabase.from("salon_lines").select("id", { count: "exact", head: true });
    return supabase.from("salon_lines").insert({ ...data, sort_order: count ?? 0 });
  });
}
