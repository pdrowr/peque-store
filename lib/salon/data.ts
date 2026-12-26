import type { createClient } from "@/lib/supabase/server";
import { computePayroll, mergeProduction, owedByWorker, paidByMethod, productionByDay, ratesByDay, type Closing, type RateByDay, type Withdrawal } from "./calc";
import { fetchAll } from "@/lib/fetchAll";
import { addDays, addMonths, earliest, monthRange, today, weekDays, weekStart } from "./dates";
import { buildMonthReport, type MonthData, type MonthReport } from "./report";
import { fetchBcvRates, type BcvRates } from "./rates";
import type { Advance, Day, Flow, Line, LoggedExpense, PayrollRow, RateKind, StoredPayrollRow, Visit, Worker } from "./types";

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
  return fetchAll<Visit>((start, end) =>
    supabase.from("salon_visits").select(VISIT_COLUMNS).gte("day", from).lte("day", to).order("created_at").order("id").range(start, end)
  );
}

async function getMonthData(supabase: Client, month: string): Promise<MonthData> {
  const { first, last } = monthRange(month);
  const [flows, visits, days] = await Promise.all([
    fetchAll<Flow>((start, end) => supabase.from("salon_daily_flow").select("*").gte("day", first).lte("day", last).order("day").order("kind").order("method").range(start, end)),
    getVisits(supabase, first, last),
    supabase.from("salon_days").select("day, rate").gte("day", first).lte("day", last),
  ]);
  return { flows, visits, rates: ratesByDay(unwrap<Pick<Day, "day" | "rate">[]>(days)) };
}

export async function getMonthReport(supabase: Client, month: string): Promise<MonthReport> {
  const [current, previous, team] = await Promise.all([getMonthData(supabase, month), getMonthData(supabase, addMonths(month, -1)), getTeam(supabase)]);
  return buildMonthReport(current, previous, team);
}

const SETTLED_SHOWN = 30;

export type VisitClient = { name: string; phone: string | null };

export async function getPendingReport(supabase: Client): Promise<{ owed: Visit[]; settled: Visit[]; rates: RateByDay; clients: Map<string, VisitClient> }> {
  const [owedResult, settledResult] = await Promise.all([
    supabase.from("salon_visits").select(VISIT_COLUMNS).eq("is_credit", true).is("settled_on", null).order("day").order("created_at"),
    supabase.from("salon_visits").select(VISIT_COLUMNS).not("settled_on", "is", null).order("settled_on", { ascending: false }).limit(SETTLED_SHOWN),
  ]);
  const [owed, settled] = [unwrap<Visit[]>(owedResult), unwrap<Visit[]>(settledResult)];
  const days = [...new Set([...owed, ...settled].map((v) => v.day))];
  const [rates, booked] = await Promise.all([
    days.length === 0 ? [] : supabase.from("salon_days").select("day, rate").in("day", days).then((r) => unwrap<Pick<Day, "day" | "rate">[]>(r)),
    owed.length === 0 ? [] : supabase.from("agenda_appointments").select("visit_id, client_name, client_phone").in("visit_id", owed.map((v) => v.id)).then((r) => unwrap<{ visit_id: string; client_name: string; client_phone: string | null }[]>(r)),
  ]);
  return { owed, settled, rates: ratesByDay(rates), clients: new Map(booked.map((b) => [b.visit_id, { name: b.client_name, phone: b.client_phone }])) };
}

export async function isDayClosed(supabase: Client, day: string): Promise<boolean> {
  const { count, error } = await supabase.from("salon_payroll").select("worker_id", { count: "exact", head: true }).eq("week_start", weekStart(day)).gte("paid_through", day);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

export async function getWeekCash(supabase: Client, week: string) {
  const days = weekDays(week);
  const [first, last] = [days[0], days[6]];
  const [flows, countsResult, opening, expenses, visits, closing, withdrawals] = await Promise.all([
    supabase.from("salon_daily_flow").select("*").gte("day", first).lte("day", last),
    supabase.from("salon_days").select(DAY_COLUMNS).gte("day", first).lte("day", last),
    supabase.rpc("salon_opening_cash", { p_day: first }).single(),
    supabase.from("salon_expenses").select("id, day, description, method, amount, created_at").gte("day", first).lte("day", last).order("day").order("created_at"),
    getVisits(supabase, first, last),
    supabase.from("salon_payroll").select("paid_through, closed_at").eq("week_start", week).order("paid_through", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("salon_cash_withdrawals").select("day, usd, ves").gte("day", first).lte("day", last),
  ]);
  const counts = unwrap<Day[]>(countsResult);
  const rates = ratesByDay(counts);
  return {
    days,
    flows: unwrap<Flow[]>(flows),
    counts,
    production: productionByDay(days, visits, rates).map((p) => ({ ...p, paid: paidByMethod(visits.filter((v) => v.day === p.day), rates) })),
    opening: unwrap<{ usd: number; ves: number }>(opening as Result<{ usd: number; ves: number }>),
    expenses: unwrap<LoggedExpense[]>(expenses),
    closing: unwrap<Closing | null>(closing),
    withdrawals: unwrap<Withdrawal[]>(withdrawals),
  };
}

export type PayrollClosing = { from: string; through: string; rows: StoredPayrollRow[]; owed: Record<string, number> };
export type OpenPayroll = { from: string; last: string; through: string; rows: PayrollRow[]; owed: Record<string, number>; hasActivity: boolean };

export type WeekPayroll = {
  advances: Advance[];
  team: { workers: Worker[]; lines: Line[] };
  production: PayrollRow[];
  closings: PayrollClosing[];
  open: OpenPayroll | null;
  owed: Record<string, number>;
};

async function getCarry(supabase: Client, week: string): Promise<Record<string, number>> {
  const rows = unwrap<{ worker_id: string; net_usd: number }[]>(
    await supabase.from("salon_payroll").select("worker_id, net_usd").lte("week_start", week).order("paid_through", { ascending: false }).limit(500)
  );
  const carry: Record<string, number> = {};
  for (const row of rows) carry[row.worker_id] ??= row.net_usd;
  return carry;
}

const within = <T extends { day: string }>(rows: T[], from: string, through: string) => rows.filter((r) => r.day >= from && r.day <= through);

export async function getWeekPayroll(supabase: Client, week: string, requestedThrough?: string): Promise<WeekPayroll> {
  const days = weekDays(week);
  const [first, sunday] = [days[0], days[6]];
  const [closedResult, advancesResult, team, visits, ratesResult, carry] = await Promise.all([
    supabase.from("salon_payroll").select("*").eq("week_start", week).order("paid_through").order("worker_name"),
    supabase.from("salon_advances").select("id, day, worker_id, note, method, amount").gte("day", first).lte("day", sunday).order("day").order("created_at"),
    getTeam(supabase),
    getVisits(supabase, first, sunday),
    supabase.from("salon_days").select("day, rate").gte("day", first).lte("day", sunday),
    getCarry(supabase, week),
  ]);
  const closed = unwrap<StoredPayrollRow[]>(closedResult);
  const advances = unwrap<Advance[]>(advancesResult);
  const rates = ratesByDay(unwrap<Pick<Day, "day" | "rate">[]>(ratesResult));
  const owners = team.workers.filter((w) => w.is_owner);
  const employees = team.workers.filter((w) => !w.is_owner);
  const owedWithin = (from: string, through: string) => owedByWorker(within(visits, from, through), team.lines, rates);

  const cuts = [...new Set(closed.map((r) => r.paid_through))];
  const closings = cuts.map((through, i): PayrollClosing => {
    const from = i === 0 ? first : addDays(cuts[i - 1], 1);
    return { from, through, rows: closed.filter((r) => r.paid_through === through), owed: owedWithin(from, through) };
  });

  const from = cuts.length > 0 ? addDays(cuts[cuts.length - 1], 1) : first;
  const last = earliest(sunday, today());
  const payrollFor = (through: string) =>
    computePayroll({ week, workers: employees, lines: team.lines, visits: within(visits, from, through), advances: within(advances, from, through), rates, carry });
  const pending = from <= last ? payrollFor(last) : [];
  const through = requestedThrough && requestedThrough >= from && requestedThrough <= last ? requestedThrough : last;

  return {
    advances,
    team,
    production: [
      ...computePayroll({ week, workers: owners, lines: team.lines, visits, advances: [], rates, carry: {} }),
      ...mergeProduction([...pending, ...closed]),
    ],
    closings,
    open: from > last ? null : {
      from,
      last,
      through,
      rows: through === last ? pending : payrollFor(through),
      owed: owedWithin(from, through),
      hasActivity: pending.some((r) => r.gross_usd > 0 || r.advances_usd > 0),
    },
    owed: owedWithin(first, sunday),
  };
}
