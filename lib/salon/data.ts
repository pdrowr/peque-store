import type { createClient } from "@/lib/supabase/server";
import { computePayroll, ratesByDay } from "./calc";
import { weekDays } from "./dates";
import { fetchBcvRates } from "./rates";
import type { Advance, ClosedPayrollRow, Day, Expense, Flow, Line, PayrollRow, RateKind, Visit, Worker } from "./types";

type Client = Awaited<ReturnType<typeof createClient>>;
type Result<T> = { data: T | null; error: { message: string } | null };

const unwrap = <T>({ data, error }: Result<T>): T => {
  if (error) throw new Error(error.message);
  return data as T;
};

const DAY_COLUMNS = "day, rate_kind, rate, bcv_usd, bcv_eur, counted_usd, counted_ves";

export type DayRate = Day & { source: "saved" | "bcv" | "previous" };

export async function getTeam(supabase: Client): Promise<{ workers: Worker[]; lines: Line[] }> {
  const [workers, lines] = await Promise.all([
    supabase.from("salon_workers").select("*").order("sort_order").order("name"),
    supabase.from("salon_lines").select("*").order("sort_order").order("label"),
  ]);
  return { workers: unwrap<Worker[]>(workers), lines: unwrap<Line[]>(lines) };
}

export async function getDayRate(supabase: Client, day: string): Promise<DayRate | null> {
  const saved = unwrap<Day | null>(await supabase.from("salon_days").select(DAY_COLUMNS).eq("day", day).maybeSingle());
  if (saved) return { ...saved, source: "saved" };

  const [bcv, previousResult] = await Promise.all([
    fetchBcvRates(day),
    supabase.from("salon_days").select(DAY_COLUMNS).lt("day", day).order("day", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const previous = unwrap<Day | null>(previousResult);
  const rateKind: RateKind = previous?.rate_kind ?? "USD";
  const blank = { day, rate_kind: rateKind, counted_usd: null, counted_ves: null };
  if (bcv) return { ...blank, rate: rateKind === "USD" ? bcv.usd : bcv.eur, bcv_usd: bcv.usd, bcv_eur: bcv.eur, source: "bcv" };
  if (previous) return { ...blank, rate: previous.rate, bcv_usd: null, bcv_eur: null, source: "previous" };
  return null;
}

export async function ensureDay(supabase: Client, day: string): Promise<Day> {
  const current = await getDayRate(supabase, day);
  if (!current) throw new Error("No se pudo obtener la tasa BCV. Escríbela a mano en el Diario de ese día y vuelve a intentarlo.");
  const { source, ...row } = current;
  if (source === "saved") return row;
  const { error } = await supabase.from("salon_days").upsert(row, { onConflict: "day", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  return row;
}

export async function getVisits(supabase: Client, from: string, to: string): Promise<Visit[]> {
  return unwrap<Visit[]>(
    await supabase
      .from("salon_visits")
      .select("id, day, description, salon_charges(id, line_id, method, amount)")
      .gte("day", from)
      .lte("day", to)
      .order("created_at")
  );
}

export async function isWeekClosed(supabase: Client, week: string): Promise<boolean> {
  const { count, error } = await supabase.from("salon_payroll").select("worker_id", { count: "exact", head: true }).eq("week_start", week);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

export async function getWeekCash(supabase: Client, week: string) {
  const days = weekDays(week);
  const [first, last] = [days[0], days[6]];
  const [flows, counts, opening, expenses] = await Promise.all([
    supabase.from("salon_daily_flow").select("*").gte("day", first).lte("day", last),
    supabase.from("salon_days").select(DAY_COLUMNS).gte("day", first).lte("day", last),
    supabase.rpc("salon_opening_cash", { p_day: first }).single(),
    supabase.from("salon_expenses").select("id, day, description, method, amount").gte("day", first).lte("day", last).order("day").order("created_at"),
  ]);
  return {
    days,
    flows: unwrap<Flow[]>(flows),
    counts: unwrap<Day[]>(counts),
    opening: unwrap<{ usd: number; ves: number }>(opening as Result<{ usd: number; ves: number }>),
    expenses: unwrap<Expense[]>(expenses),
  };
}

export type WeekPayroll = {
  advances: Advance[];
  team: { workers: Worker[]; lines: Line[] };
  owners: PayrollRow[];
  open: PayrollRow[];
  closed: ClosedPayrollRow[] | null;
};

async function getCarry(supabase: Client, week: string): Promise<Record<string, number>> {
  const rows = unwrap<{ worker_id: string; net_usd: number }[]>(
    await supabase.from("salon_payroll").select("worker_id, net_usd").lt("week_start", week).order("week_start", { ascending: false }).limit(500)
  );
  const carry: Record<string, number> = {};
  for (const row of rows) carry[row.worker_id] ??= row.net_usd;
  return carry;
}

export async function getWeekPayroll(supabase: Client, week: string): Promise<WeekPayroll> {
  const days = weekDays(week);
  const [first, last] = [days[0], days[6]];
  const [closedResult, advancesResult, team, visits, rates, carry] = await Promise.all([
    supabase.from("salon_payroll").select("*").eq("week_start", week).order("worker_name"),
    supabase.from("salon_advances").select("id, day, worker_id, note, method, amount").gte("day", first).lte("day", last).order("day").order("created_at"),
    getTeam(supabase),
    getVisits(supabase, first, last),
    supabase.from("salon_days").select("day, rate").gte("day", first).lte("day", last),
    getCarry(supabase, week),
  ]);
  const closed = unwrap<ClosedPayrollRow[]>(closedResult);
  const advances = unwrap<Advance[]>(advancesResult);
  const rows = computePayroll({ week, ...team, visits, advances, carry, rates: ratesByDay(unwrap<Pick<Day, "day" | "rate">[]>(rates)) });
  const ownerIds = new Set(team.workers.filter((w) => w.is_owner).map((w) => w.id));
  return {
    advances,
    team,
    owners: rows.filter((r) => ownerIds.has(r.worker_id)),
    open: rows.filter((r) => !ownerIds.has(r.worker_id)),
    closed: closed.length > 0 ? closed : null,
  };
}
