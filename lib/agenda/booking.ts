import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { addDays, isDay, today } from "@/lib/salon/dates";
import { getBusy, getConfig, getOffer, getSchedule } from "./data";
import { normalizePhone } from "./messages";
import { lacksMain, MAX_QUANTITY } from "./services";
import { leastBusy, shiftsFor, startsOf, workersByStart } from "./slots";
import { earliestStart } from "./time";
import type { OpenDay } from "./types";
import { pickPeople, planVisit, sharesSlot } from "./visit";

export const TAKEN = "Esa hora ya no está libre. Elige otra.";
const OVERLAP_CODE = "23P01";
const TWICE_CODE = "23505";
const CHECK_CODE = "23514";
const RAISED_CODE = "P0001";

export class BookingError extends Error {}

const selection = { workerId: z.string().uuid().nullable(), serviceIds: z.array(z.string().uuid()).min(1, "Elige al menos un servicio").max(20, "Elige máximo 20 servicios").refine((ids) => new Set(ids).size === ids.length) };

export const slotsSchema = z.object(selection);
export type SlotsInput = z.input<typeof slotsSchema>;

export const clientName = z.string().trim().min(2, "Escribe el nombre").max(80);

const base = {
  ...selection,
  quantities: z.record(z.string().uuid(), z.number().int().min(1).max(MAX_QUANTITY)).default({}),
  day: z.string().refine(isDay, "Fecha inválida"),
  starts: z.number().int().min(0).max(1439),
  name: clientName,
};
export const requiredPhone = z.string().max(30).transform((raw, ctx) => {
  const digits = normalizePhone(raw);
  if (!digits) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Revisa el número de WhatsApp. Ejemplo: 0412 000 0000" });
  return digits;
});

export const optionalPhone = z.union([z.literal("").transform(() => null), requiredPhone]);

export const requestSchema = z.object({ ...base, phone: requiredPhone });
export const manualSchema = z.object({ ...base, phone: optionalPhone });
export type BookingInput = z.input<typeof requestSchema>;

export type SlotsResult = { ok: true; days: OpenDay[] } | { ok: false; error: string };
export type BookingResult = { ok: true; id: string; workerNames: string[] } | { ok: false; error: string };

type Options = { bySalon: boolean };

async function loadSlots(supabase: SupabaseClient, { workerId, serviceIds }: SlotsInput, { bySalon }: Options, onlyDay?: string) {
  const [config, offer] = await Promise.all([getConfig(supabase), getOffer(supabase)]);
  if (!config.enabled && !bySalon) throw new BookingError("Por ahora no estamos recibiendo reservas.");
  const services = offer.services.filter((s) => serviceIds.includes(s.id));
  if (services.length !== serviceIds.length) throw new BookingError("Uno de los servicios ya no está disponible.");
  if (!bySalon && lacksMain(services, offer.services.filter((s) => !workerId || s.worker_ids.includes(workerId)))) throw new BookingError("Elige al menos un servicio principal.");
  const ordered = serviceIds.map((id) => services.find((s) => s.id === id)!);
  const { parts, people } = planVisit(ordered, workerId, offer.feetWorkerId);
  if (!pickPeople(people)) throw new BookingError("Nadie puede hacer juntos esos servicios. Cambia tu selección.");

  const first = today();
  const all = Array.from({ length: config.horizon_days + 1 }, (_, i) => addDays(first, i));
  const days = onlyDay ? all.filter((d) => d === onlyDay) : all;
  const [schedule, busy] = await Promise.all([getSchedule(supabase, first), getBusy(supabase, first, all.at(-1)!)]);
  const slots = days.map((day) => {
    const earliest = earliestStart(day, bySalon ? 0 : config.lead_hours);
    const free = people.map((workerIds) => workersByStart({ ...schedule, day, workerIds, busy, minutes: offer.minutes, earliest }));
    const shared = people.map((workerIds, i) => workerIds.filter((id) => sharesSlot(parts[i], id, offer.feetWorkerId)));
    const starts = parts.length === 1 && shared[0].length > 0 ? startsOf(shiftsFor(shared[0][0], day, schedule)).filter((s) => s >= earliest) : [...free[0].keys()];
    const byStart = new Map(starts.map((start) => [start, free.map((f, i) => [...new Set([...(f.get(start) ?? []), ...shared[i]])])]));
    return { day, byStart: new Map([...byStart].filter(([, options]) => pickPeople(options))) };
  });
  return { slots, busy, parts, workers: offer.workers };
}

export async function findOpenDays(supabase: SupabaseClient, input: SlotsInput, options: Options): Promise<SlotsResult> {
  const { slots } = await loadSlots(supabase, input, options);
  return { ok: true, days: slots.map(({ day, byStart }) => ({ day, starts: [...byStart.keys()] })) };
}

export async function book(supabase: SupabaseClient, input: z.output<typeof manualSchema>, options: Options): Promise<BookingResult> {
  const { slots, busy, parts, workers } = await loadSlots(supabase, input, options, input.day);
  const chosen = pickPeople(slots[0]?.byStart.get(input.starts) ?? [], (ids) => leastBusy(ids, input.day, busy));
  if (!chosen) return { ok: false, error: TAKEN };
  const [serviceIds, secondServiceIds = []] = parts.map((services) => services.map((s) => s.id));
  const { data, error } = await supabase.rpc("agenda_book", {
    p_worker: chosen[0],
    p_day: input.day,
    p_starts: input.starts,
    p_services: serviceIds,
    p_quantities: input.quantities,
    p_name: input.name,
    p_phone: input.phone,
    p_status: options.bySalon ? "confirmed" : "pending",
    p_second_worker: chosen[1] ?? null,
    p_second_services: secondServiceIds,
  });
  if (error?.code === OVERLAP_CODE) return { ok: false, error: TAKEN };
  if (error?.code === RAISED_CODE) return { ok: false, error: error.message };
  if (error) throw new Error(error.message);
  return { ok: true, id: data as string, workerNames: chosen.map((id) => workers.find((w) => w.id === id)!.name) };
}

export function moveResult(error: { code?: string; message: string } | null) {
  if (error?.code === OVERLAP_CODE) return { error: { message: "Esa persona ya tiene una cita a esa hora." } };
  if (error?.code === TWICE_CODE) return { error: { message: "Esa persona ya atiende otra parte de esta cita." } };
  if (error?.code === CHECK_CODE) return { error: { message: "La cita terminaría después de la medianoche." } };
  return { error };
}
