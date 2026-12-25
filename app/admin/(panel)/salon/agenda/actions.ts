"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { book, findOpenDays, manualSchema, moveResult, slotsSchema, type BookingInput, type BookingResult, type SlotsInput, type SlotsResult } from "@/lib/agenda/booking";
import { getConfig, getVisit } from "@/lib/agenda/data";
import { MAX_QUANTITY } from "@/lib/agenda/services";
import type { AppointmentStatus } from "@/lib/agenda/types";
import { ensureDay } from "@/lib/salon/data";
import { isDay, today } from "@/lib/salon/dates";
import { cents, fromUsd } from "@/lib/salon/money";
import { mutate, notFound, type SalonResult } from "@/lib/salon/mutate";
import { METHOD_KEYS } from "@/lib/salon/types";
import { createClient } from "@/lib/supabase/server";

const uuid = z.string().uuid();
const day = z.string().refine(isDay, "Fecha inválida");
const LAST_MINUTE = 1440;
const blocks = z
  .array(z.number().int().min(0).max(LAST_MINUTE - 1))
  .max(24, "Máximo 24 bloques por día")
  .transform((starts) => [...new Set(starts)].sort((a, b) => a - b));

const failure = (e: unknown) => ({ ok: false, error: e instanceof Error ? e.message : "No se pudo guardar" }) as const;

export async function findSalonSlots(input: SlotsInput): Promise<SlotsResult> {
  await requireAdmin();
  const parsed = slotsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    return await findOpenDays(await createClient(), parsed.data, { bySalon: true });
  } catch (e) {
    return failure(e);
  }
}

export async function createAppointment(input: BookingInput): Promise<BookingResult> {
  await requireAdmin();
  const parsed = manualSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const result = await book(await createClient(), parsed.data, { bySalon: true });
    if (result.ok) revalidatePath("/admin/salon", "layout");
    return result;
  } catch (e) {
    return failure(e);
  }
}

async function changeStatus(id: string, from: AppointmentStatus[], to: AppointmentStatus): Promise<SalonResult> {
  return mutate(uuid, id, async (supabase, rowId) => {
    const { data } = await supabase.from("agenda_appointments").select("group_id").eq("id", rowId).maybeSingle();
    if (!data) return notFound;
    const { error, count } = await supabase.from("agenda_appointments").update({ status: to }, { count: "exact" }).eq("group_id", data.group_id).in("status", from);
    return error ? { error } : count ? undefined : notFound;
  });
}

export async function approveAppointment(id: string) {
  return changeStatus(id, ["pending"], "confirmed");
}

export async function rejectAppointment(id: string) {
  return changeStatus(id, ["pending"], "rejected");
}

export async function cancelAppointment(id: string) {
  return changeStatus(id, ["confirmed"], "cancelled");
}

const moveSchema = z.object({ id: uuid, worker_id: uuid, day, starts: z.number({ message: "Escribe una hora válida" }).int().min(0).max(1439) });

export async function moveAppointment(input: z.input<typeof moveSchema>) {
  return mutate(moveSchema, input, async (supabase, data) =>
    moveResult((await supabase.rpc("agenda_move", { p_id: data.id, p_worker: data.worker_id, p_day: data.day, p_starts: data.starts })).error)
  );
}

const servicesSchema = z.object({
  id: uuid,
  items: z.array(z.object({ service_id: uuid, worker_id: uuid, quantity: z.number().int().min(1).max(MAX_QUANTITY) })).min(1, "Elige al menos un servicio").max(20, "Elige máximo 20 servicios"),
});

export async function saveAppointmentServices(input: z.input<typeof servicesSchema>) {
  return mutate(servicesSchema, input, async (supabase, data) => moveResult((await supabase.rpc("agenda_set_services", { p_id: data.id, p_items: data.items })).error));
}

const completeSchema = z.object({ id: uuid, method: z.enum(METHOD_KEYS), is_credit: z.boolean() });

export async function completeAppointment(input: z.input<typeof completeSchema>) {
  return mutate(completeSchema, input, async (supabase, data) => {
    const visit = await getVisit(supabase, data.id);
    if (visit.length === 0) return notFound;
    const [appointment] = visit;
    const items = visit.flatMap((part) => part.items);
    if (appointment.day > today()) throw new Error("Podrás pasarla al Diario el día de la cita.");
    const { rate } = await ensureDay(supabase, appointment.day);
    const byLine = new Map<string, number>();
    for (const item of items) byLine.set(item.line_id, cents((byLine.get(item.line_id) ?? 0) + item.price_usd));
    return supabase.rpc("agenda_complete", {
      p_id: data.id,
      p_description: `${appointment.client_name} · ${items.map((i) => i.name).join(" + ")}`.slice(0, 160),
      p_charges: [...byLine].map(([line_id, usd]) => ({ line_id, method: data.method, amount: fromUsd(usd, data.method, rate) })),
      p_is_credit: data.is_credit,
    });
  });
}

const serviceSchema = z.object({
  id: uuid.nullable(),
  name: z.string().trim().min(1, "Escribe el nombre del servicio").max(60),
  category: z.string().trim().min(1, "Elige el tipo").max(40),
  price_usd: z.number({ message: "Escribe un precio válido" }).positive("El precio debe ser mayor a cero").max(99_999).transform(cents),
  active: z.boolean(),
  is_addon: z.boolean(),
  per_unit: z.boolean(),
  line_ids: z.array(uuid).min(1, "Elige quién lo hace"),
});

export async function saveService(input: z.input<typeof serviceSchema>) {
  return mutate(serviceSchema, input, async (supabase, data) =>
    supabase.rpc("agenda_save_service", { p_id: data.id, p_name: data.name, p_category: data.category, p_minutes: (await getConfig(supabase)).visit_minutes, p_price_usd: data.price_usd, p_active: data.active, p_lines: data.line_ids, p_is_addon: data.is_addon, p_per_unit: data.per_unit })
  );
}

export async function deleteService(id: string) {
  return mutate(uuid, id, async (supabase, rowId) => {
    const { error, count } = await supabase.from("agenda_services").delete({ count: "exact" }).eq("id", rowId);
    return error ? { error } : count ? undefined : notFound;
  });
}

const hoursSchema = z.object({ worker_id: uuid, week: z.array(blocks).length(7) });

export async function saveHours(input: z.input<typeof hoursSchema>) {
  return mutate(hoursSchema, input, async (supabase, data) =>
    supabase.from("agenda_hours").upsert(data.week.map((dayBlocks, i) => ({ worker_id: data.worker_id, weekday: i + 1, blocks: dayBlocks })), { onConflict: "worker_id,weekday" })
  );
}

const exceptionSchema = z.object({ day: day.refine((d) => d >= today(), "Elige una fecha de hoy en adelante"), worker_id: uuid.nullable(), blocks });

export async function saveException(input: z.input<typeof exceptionSchema>) {
  return mutate(exceptionSchema, input, async (supabase, data) => supabase.from("agenda_exceptions").upsert(data, { onConflict: "day,worker_id" }));
}

export async function deleteException(id: string) {
  return mutate(uuid, id, async (supabase, rowId) => {
    const { error, count } = await supabase.from("agenda_exceptions").delete({ count: "exact" }).eq("id", rowId);
    return error ? { error } : count ? undefined : notFound;
  });
}

const configSchema = z.object({ enabled: z.boolean(), lead_hours: z.number().int().min(0).max(168), horizon_days: z.number().int().min(1).max(90), feet_worker_id: uuid.nullable() });

export async function saveConfig(input: z.input<typeof configSchema>) {
  return mutate(configSchema, input, async (supabase, data) => supabase.from("agenda_config").update(data).eq("id", true));
}

const blocksSchema = z
  .object({ blocks: blocks.refine((starts) => starts.length > 0, "Deja al menos un bloque"), visit_minutes: z.number().int().min(15).max(600) })
  .refine((c) => c.blocks.every((b) => b + c.visit_minutes <= LAST_MINUTE), "El último bloque terminaría después de la medianoche");

export async function saveBlocks(input: z.input<typeof blocksSchema>) {
  return mutate(blocksSchema, input, async (supabase, data) => supabase.from("agenda_config").update(data).eq("id", true));
}
