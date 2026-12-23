import type { createClient } from "@/lib/supabase/server";
import { computePayroll, owedByWorker, paidByMethod, productionByDay, ratesByDay, type RateByDay } from "./calc";
import { today, weekDays } from "./dates";
import { fetchBcvRates, type BcvRates } from "./rates";
import type { Advance, ClosedPayrollRow, Day, Expense, Flow, Line, PayrollRow, RateKind, Visit, Worker } from "./types";

type Client = Awaited<ReturnType<typeof createClient>>;
type Result<T> = { data: T | null; error: { message: string } | null };

const unwrap = <T>({ data, error }: Result<T>): T => {
  if (error) throw new Error(error.message);
  return data as T;
};

const DAY_COLUMNS = "day, rate_kind, rate, is_custom, bcv_usd, bcv_eur, counted_usd, counted_ves";

const VISIT_COLUMNS = "id, day, description, is_credit, settled_on, settled_method, settled_amount, salon_charges(id, line_id, method, amount)";

export type DayRate = Day & { source: "saved" | "bcv" | "custom" | "previous" };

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

  const [bcv, latestResult] = await Promise.all([
    fetchBcvRates(day),
    supabase.from("salon_days").select(DAY_COLUMNS).order("day", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return unsavedDayRate(day, bcv, unwrap<Day | null>(latestResult));
}

export function unsavedDayRate(day: string, bcv: BcvRates | null, latest: Day | null): DayRate | null {
  const rateKind: RateKind = latest?.rate_kind ?? "USD";
  const blank = { day, rate_kind: rateKind, is_custom: false, bcv_usd: bcv?.usd ?? null, bcv_eur: bcv?.eur ?? null, counted_usd: null, counted_ves: null };
  if (latest?.is_custom) return { ...blank, rate: latest.rate, is_custom: true, source: "custom" };
  if (bcv) return { ...blank, rate: rateKind === "USD" ? bcv.usd : bcv.eur, source: "bcv" };
  if (latest) return { ...blank, rate: latest.rate, source: "previous" };
  return null;
}

export async function getWeekRate(supabase: Client, week: string): Promise<Day | null> {
  const last = weekDays(week)[6];
  const saved = unwrap<Day | null>(
    await supabase.from("salon_days").select(DAY_COLUMNS).gte("day", week).lte("day", last).order("day", { ascending: false }).limit(1).maybeSingle()
  );
  const now = today();
  return saved ?? getDayRate(supabase, last < now ? last : now);
}

export async function fillMissingBcv(supabase: Client): Promise<void> {
  const missing = unwrap<{ day: string }[]>(await supabase.from("salon_days").select("day").is("bcv_usd", null).order("day", { ascending: false }).limit(31));
  await Promise.all(missing.map(async ({ day }) => {
    const bcv = await fetchBcvRates(day);
    if (bcv) unwrap(await supabase.from("salon_days").update({ bcv_usd: bcv.usd, bcv_eur: bcv.eur }).eq("day", day));
  }));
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
      .select(VISIT_COLUMNS)
      .gte("day", from)
      .lte("day", to)
      .order("created_at")
  );
}

const SETTLED_SHOWN = 30;

export async function getPendingReport(supabase: Client): Promise<{ owed: Visit[]; settled: Visit[]; rates: RateByDay }> {
  const [owedResult, settledResult] = await Promise.all([
    supabase.from("salon_visits").select(VISIT_COLUMNS).eq("is_credit", true).is("settled_on", null).order("day").order("created_at"),
    supabase.from("salon_visits").select(VISIT_COLUMNS).not("settled_on", "is", null).order("settled_on", { ascending: false }).limit(SETTLED_SHOWN),
  ]);
  const [owed, settled] = [unwrap<Visit[]>(owedResult), unwrap<Visit[]>(settledResult)];
  const days = [...new Set([...owed, ...settled].map((v) => v.day))];
  const rates = days.length === 0 ? [] : unwrap<Pick<Day, "day" | "rate">[]>(await supabase.from("salon_days").select("day, rate").in("day", days));
  return { owed, settled, rates: ratesByDay(rates) };
}

export async function isWeekClosed(supabase: Client, week: string): Promise<boolean> {
  const { count, error } = await supabase.from("salon_payroll").select("worker_id", { count: "exact", head: true }).eq("week_start", week);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

export async function getWeekCash(supabase: Client, week: string) {
  const days = weekDays(week);
  const [first, last] = [days[0], days[6]];
  const [flows, countsResult, opening, expenses, visits] = await Promise.all([
    supabase.from("salon_daily_flow").select("*").gte("day", first).lte("day", last),
    supabase.from("salon_days").select(DAY_COLUMNS).gte("day", first).lte("day", last),
    supabase.rpc("salon_opening_cash", { p_day: first }).single(),
    supabase.from("salon_expenses").select("id, day, description, method, amount").gte("day", first).lte("day", last).order("day").order("created_at"),
    getVisits(supabase, first, last),
  ]);
  const counts = unwrap<Day[]>(countsResult);
  const rates = ratesByDay(counts);
  return {
    days,
    flows: unwrap<Flow[]>(flows),
    counts,
    production: productionByDay(days, visits, rates).map((p) => ({ ...p, paid: paidByMethod(visits.filter((v) => v.day === p.day), rates) })),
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
  owed: Record<string, number>;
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
  const [closedResult, advancesResult, team, visits, ratesResult, carry] = await Promise.all([
    supabase.from("salon_payroll").select("*").eq("week_start", week).order("worker_name"),
    supabase.from("salon_advances").select("id, day, worker_id, note, method, amount").gte("day", first).lte("day", last).order("day").order("created_at"),
    getTeam(supabase),
    getVisits(supabase, first, last),
    supabase.from("salon_days").select("day, rate").gte("day", first).lte("day", last),
    getCarry(supabase, week),
  ]);
  const closed = unwrap<ClosedPayrollRow[]>(closedResult);
  const advances = unwrap<Advance[]>(advancesResult);
  const rates = ratesByDay(unwrap<Pick<Day, "day" | "rate">[]>(ratesResult));
  const rows = computePayroll({ week, ...team, visits, advances, carry, rates });
  const ownerIds = new Set(team.workers.filter((w) => w.is_owner).map((w) => w.id));
  return {
    advances,
    team,
    owners: rows.filter((r) => ownerIds.has(r.worker_id)),
    open: rows.filter((r) => !ownerIds.has(r.worker_id)),
    closed: closed.length > 0 ? closed : null,
    owed: owedByWorker(visits, team.lines, rates),
  };
}
