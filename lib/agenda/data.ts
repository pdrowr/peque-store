import type { SupabaseClient } from "@supabase/supabase-js";
import { today } from "@/lib/salon/dates";
import type { Line, Worker } from "@/lib/salon/types";
import { blockShifts, type Schedule } from "./slots";
import type { AgendaConfig, BookedItem, Busy, Exception, GroupedAppointment, MinutesBy, PublicService, Service, WorkerHours } from "./types";
import { HOLDS_SLOT } from "./types";
import { oncePerVisit } from "./visit";

type Result = { data: unknown; error: { message: string } | null };

const unwrap = <T>({ data, error }: Result): T => {
  if (error) throw new Error(error.message);
  return data as T;
};

const APPOINTMENT_COLUMNS = "id, group_id, worker_id, day, starts, ends, client_name, client_phone, status, visit_id, shared, reminded_at";

export async function getConfig(supabase: SupabaseClient): Promise<AgendaConfig> {
  return unwrap(await supabase.from("agenda_config").select("enabled, lead_hours, horizon_days, blocks, visit_minutes, feet_worker_id").single());
}

const minutesByWorker = (workers: { id: string; visit_minutes: number | null }[], { visit_minutes }: AgendaConfig): MinutesBy =>
  Object.fromEntries(workers.map((w) => [w.id, w.visit_minutes ?? visit_minutes]));

export async function getServices(supabase: SupabaseClient): Promise<Service[]> {
  const [services, links] = await Promise.all([
    supabase.from("agenda_services").select("id, name, category, minutes, price_usd, active, is_addon, per_unit").order("category").order("name"),
    supabase.from("agenda_service_lines").select("service_id, line_id"),
  ]);
  const lines = unwrap<{ service_id: string; line_id: string }[]>(links);
  return unwrap<Omit<Service, "line_ids">[]>(services).map((s) => ({ ...s, line_ids: lines.filter((l) => l.service_id === s.id).map((l) => l.line_id) }));
}

export async function getSchedule(supabase: SupabaseClient, from: string): Promise<Schedule & { minutesBy: MinutesBy }> {
  const [config, hours, exceptions, workers] = await Promise.all([
    getConfig(supabase),
    supabase.from("agenda_hours").select("worker_id, weekday, blocks"),
    supabase.from("agenda_exceptions").select("id, day, worker_id, blocks").gte("day", from).order("day"),
    supabase.from("salon_workers").select("id, visit_minutes"),
  ]);
  const withShifts = <T extends { blocks: number[] }>({ blocks, ...row }: T) => ({ ...row, shifts: blockShifts(blocks, config) });
  return {
    hours: unwrap<(Omit<WorkerHours, "shifts"> & { blocks: number[] })[]>(hours).map(withShifts),
    exceptions: unwrap<(Omit<Exception, "shifts"> & { blocks: number[] })[]>(exceptions).map(withShifts),
    minutesBy: minutesByWorker(unwrap(workers), config),
  };
}

export async function getBusy(supabase: SupabaseClient, from: string, to: string): Promise<Busy[]> {
  return unwrap(await supabase.from("agenda_appointments").select("worker_id, day, starts, ends").gte("day", from).lte("day", to).eq("shared", false).in("status", HOLDS_SLOT));
}

async function withItems(supabase: SupabaseClient, result: Result): Promise<GroupedAppointment[]> {
  const appointments = unwrap<Omit<GroupedAppointment, "items">[]>(result);
  if (appointments.length === 0) return [];
  const items = unwrap<BookedItem[]>(
    await supabase.from("agenda_items").select("id, appointment_id, service_id, line_id, name, minutes, quantity, price_usd, is_split").in("appointment_id", appointments.map((a) => a.id)).order("name")
  );
  return appointments.map((a) => ({ ...a, items: items.filter((i) => i.appointment_id === a.id) }));
}

export async function getAppointments(supabase: SupabaseClient, day: string): Promise<GroupedAppointment[]> {
  return withItems(supabase, await supabase.from("agenda_appointments").select(APPOINTMENT_COLUMNS).eq("day", day).order("starts"));
}

export async function getVisit(supabase: SupabaseClient, id: string): Promise<GroupedAppointment[]> {
  const { data } = await supabase.from("agenda_appointments").select("group_id").eq("id", id).maybeSingle();
  return data ? withItems(supabase, await supabase.from("agenda_appointments").select(APPOINTMENT_COLUMNS).eq("group_id", data.group_id)) : [];
}

export async function getRequests(supabase: SupabaseClient): Promise<Omit<GroupedAppointment, "items">[]> {
  return oncePerVisit(unwrap<Omit<GroupedAppointment, "items">[]>(await supabase.from("agenda_appointments").select(APPOINTMENT_COLUMNS).eq("status", "pending").gte("day", today()).order("day").order("starts")));
}

export async function countRequests(supabase: SupabaseClient): Promise<number> {
  const { data } = await supabase.from("agenda_appointments").select("group_id").eq("status", "pending").gte("day", today());
  return oncePerVisit(data ?? []).length;
}

export async function getSalonPhone(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.from("settings").select("value").eq("key", "whatsapp_number").maybeSingle();
  return data?.value.replace(/\D/g, "") || null;
}

export type Offer = { workers: { id: string; name: string }[]; services: PublicService[]; minutes: number; minutesBy: MinutesBy; feetWorkerId: string | null };

export async function getOffer(supabase: SupabaseClient): Promise<Offer> {
  const [config, services, workersResult, linesResult] = await Promise.all([
    getConfig(supabase),
    getServices(supabase),
    supabase.from("salon_workers").select("id, name, visit_minutes").eq("active", true).order("sort_order").order("name"),
    supabase.from("salon_lines").select("id, worker_id").eq("active", true),
  ]);
  const workers = unwrap<(Pick<Worker, "id" | "name"> & { visit_minutes: number | null })[]>(workersResult);
  const lines = unwrap<Pick<Line, "id" | "worker_id">[]>(linesResult);
  const offered = services
    .filter((s) => s.active)
    .map(({ id, name, category, price_usd, is_addon, per_unit, line_ids }) => ({
      id, name, category, price_usd, is_addon, per_unit,
      worker_ids: workers.filter((w) => lines.some((l) => l.worker_id === w.id && line_ids.includes(l.id))).map((w) => w.id),
    }))
    .filter((s) => s.worker_ids.length > 0);
  return { workers: workers.filter((w) => offered.some((s) => s.worker_ids.includes(w.id))).map(({ id, name }) => ({ id, name })), services: offered, minutes: config.visit_minutes, minutesBy: minutesByWorker(workers, config), feetWorkerId: workers.find((w) => w.id === config.feet_worker_id)?.id ?? null };
}
