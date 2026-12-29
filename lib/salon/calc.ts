import { weekDays } from "./dates";
import { cents, fromUsd, sum, toUsd } from "./money";
import { DEFAULT_METHOD, METHODS, METHOD_KEYS, type Advance, type Day, type Flow, type Line, type LoggedExpense, type Method, type PayrollLine, type PayrollRow, type Visit, type Worker } from "./types";

export type RateByDay = Record<string, number>;

export const ratesByDay = (days: Pick<Day, "day" | "rate">[]): RateByDay =>
  Object.fromEntries(days.map((d) => [d.day, d.rate]));

const rateFor = (rates: RateByDay, day: string) => {
  const rate = rates[day];
  if (!rate) throw new Error(`Falta la tasa del ${day}`);
  return rate;
};

export function lineTotals(visits: Visit[], rates: RateByDay): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const visit of visits) {
    for (const charge of visit.salon_charges) {
      totals[charge.line_id] = (totals[charge.line_id] ?? 0) + toUsd(charge.amount, charge.method, rateFor(rates, visit.day));
    }
  }
  return Object.fromEntries(Object.entries(totals).map(([id, total]) => [id, cents(total)]));
}

export const isOwed = (visit: Visit) => visit.is_credit && visit.settled_on == null;

export const visitUsd = (visit: Visit, rates: RateByDay) => sum(Object.values(lineTotals([visit], rates)));

export function expectedMethod(visit: Pick<Visit, "salon_charges">): Method {
  const methods = new Set(visit.salon_charges.map((c) => c.method));
  return methods.size === 1 ? [...methods][0] : DEFAULT_METHOD;
}

export const owedUsd = (visits: Visit[], rates: RateByDay) => sum(visits.filter(isOwed).map((v) => visitUsd(v, rates)));

export function owedByWorker(visits: Visit[], lines: Line[], rates: RateByDay): Record<string, number> {
  const totals = lineTotals(visits.filter(isOwed), rates);
  const owed: Record<string, number> = {};
  for (const line of lines) if (totals[line.id]) owed[line.worker_id] = sum([owed[line.worker_id] ?? 0, totals[line.id]]);
  return owed;
}

export type DayProduction = { day: string; byLine: Record<string, number>; usd: number; ves: number; owed: number };

export function productionByDay(days: string[], visits: Visit[], rates: RateByDay): DayProduction[] {
  return days.map((day) => {
    const own = visits.filter((v) => v.day === day);
    const byLine = lineTotals(own, rates);
    const ves = own.flatMap((v) => v.salon_charges).map((c) => (METHODS[c.method].currency === "VES" ? c.amount : fromUsd(c.amount, "efectivo_bs", rateFor(rates, day))));
    return { day, byLine, usd: sum(Object.values(byLine)), ves: sum(ves), owed: owedUsd(own, rates) };
  });
}

export type PaidByMethod = Record<Method, number>;

const MAIN_METHODS: Method[] = ["pago_movil", "efectivo_bs", "efectivo_usd"];
const OCCASIONAL_METHODS: Method[] = ["zelle", "punto"];

export const methodColumns = (isUsed: (method: Method) => boolean): Method[] => [...MAIN_METHODS, ...OCCASIONAL_METHODS.filter(isUsed)];

export function paidByMethod(visits: Visit[], rates: RateByDay): PaidByMethod {
  const paid: PaidByMethod = { pago_movil: 0, efectivo_bs: 0, efectivo_usd: 0, zelle: 0, punto: 0 };
  for (const visit of visits.filter((v) => !isOwed(v))) {
    for (const charge of visit.salon_charges) {
      paid[visit.settled_method ?? charge.method] += toUsd(charge.amount, charge.method, rateFor(rates, visit.day));
    }
  }
  for (const method of METHOD_KEYS) paid[method] = cents(paid[method]);
  return paid;
}

type PayrollInput = {
  week: string;
  workers: Worker[];
  lines: Line[];
  visits: Visit[];
  advances: Advance[];
  rates: RateByDay;
  carry: Record<string, number>;
};

export function computePayroll({ week, workers, lines, visits, advances, rates, carry }: PayrollInput): PayrollRow[] {
  const totalsByDay = weekDays(week).map((day) => lineTotals(visits.filter((v) => v.day === day), rates));

  return workers.flatMap((worker) => {
    const detail = lines
      .filter((line) => line.worker_id === worker.id)
      .map((line) => {
        const days = totalsByDay.map((totals) => totals[line.id] ?? 0);
        const total = sum(days);
        const pct = worker.is_owner ? 0 : line.commission_pct;
        return { active: line.active, label: line.label, pct, days, total, commission: cents((total * pct) / 100) };
      })
      .filter((line) => line.active || line.total > 0)
      .map(({ active: _active, ...line }) => line);

    const advancesUsd = sum(
      advances.filter((a) => a.worker_id === worker.id).map((a) => cents(toUsd(a.amount, a.method, rateFor(rates, a.day))))
    );
    const gross = sum(detail.map((d) => d.total));
    const commission = sum(detail.map((d) => d.commission));
    const carryUsd = Math.min(0, carry[worker.id] ?? 0);
    const hasActivity = gross > 0 || advancesUsd > 0 || carryUsd < 0;
    if (!worker.active && !hasActivity) return [];

    return [{
      worker_id: worker.id,
      worker_name: worker.name,
      detail,
      gross_usd: gross,
      commission_usd: commission,
      advances_usd: advancesUsd,
      carry_usd: carryUsd,
      net_usd: sum([commission, -advancesUsd, carryUsd]),
    }];
  });
}

export function mergeProduction(rows: PayrollRow[]): PayrollRow[] {
  const byWorker = new Map<string, PayrollRow>();
  for (const row of rows) {
    const merged = byWorker.get(row.worker_id);
    if (!merged) { byWorker.set(row.worker_id, row); continue; }
    const detail = [...merged.detail];
    for (const line of row.detail) {
      const at = detail.findIndex((l) => l.label === line.label && l.pct === line.pct);
      if (at < 0) detail.push(line);
      else detail[at] = addLines(detail[at], line);
    }
    byWorker.set(row.worker_id, { ...merged, detail });
  }
  return [...byWorker.values()].map((row) => ({
    ...row,
    detail: row.detail.filter((line) => line.total > 0 || !row.detail.some((other) => other !== line && other.label === line.label)),
  }));
}

const addLines = (a: PayrollLine, b: PayrollLine): PayrollLine => ({
  ...a,
  days: a.days.map((usd, i) => sum([usd, b.days[i]])),
  total: sum([a.total, b.total]),
  commission: sum([a.commission, b.commission]),
});

export type Closing = { paid_through: string; closed_at: string };

export function splitAtClosing(flows: Flow[], expenses: LoggedExpense[], { paid_through, closed_at }: Closing): { closing: Flow[]; since: Flow[] } {
  const isLate = (f: Flow) => f.kind !== "nomina" && f.day > paid_through;
  const isLateExpense = (e: LoggedExpense) => e.day > paid_through || new Date(e.created_at) > new Date(closed_at);
  const asFlow = (e: LoggedExpense): Flow => ({ day: e.day, kind: "gasto", method: e.method, currency: METHODS[e.method].currency, amount: -e.amount });
  const others = flows.filter((f) => f.kind !== "gasto");
  return {
    closing: [...others.filter((f) => !isLate(f)), ...expenses.filter((e) => !isLateExpense(e)).map(asFlow)],
    since: [...others.filter(isLate), ...expenses.filter(isLateExpense).map(asFlow)],
  };
}

export type CashSide = { income: number; outcome: number; expected: number; counted: number | null; difference: number | null };
export type CashDay = { day: string; usd: CashSide; ves: CashSide; withdrawn: boolean };
export type Withdrawal = { day: string; usd: number; ves: number };

export function computeCash(days: string[], flows: Flow[], counts: Pick<Day, "day" | "counted_usd" | "counted_ves">[], opening: { usd: number; ves: number }, withdrawals: Withdrawal[] = []): CashDay[] {
  const side = (currency: "USD" | "VES", cashMethod: "efectivo_usd" | "efectivo_bs", countedKey: "counted_usd" | "counted_ves", start: number, taken: (w: Withdrawal) => number) => {
    let balance = start;
    return days.map((day): CashSide => {
      const own = flows.filter((f) => f.day === day && f.currency === currency);
      const income = sum(own.filter((f) => f.amount > 0).map((f) => f.amount));
      const outcome = sum(own.filter((f) => f.amount < 0).map((f) => -f.amount));
      const expected = sum([balance, ...own.filter((f) => f.method === cashMethod).map((f) => f.amount), ...withdrawals.filter((w) => w.day === day).map((w) => -taken(w))]);
      const counted = counts.find((c) => c.day === day)?.[countedKey] ?? null;
      balance = counted ?? expected;
      return { income, outcome, expected, counted, difference: counted == null ? null : sum([counted, -expected]) };
    });
  };
  const usd = side("USD", "efectivo_usd", "counted_usd", opening.usd, (w) => w.usd);
  const ves = side("VES", "efectivo_bs", "counted_ves", opening.ves, (w) => w.ves);
  return days.map((day, i) => ({ day, usd: usd[i], ves: ves[i], withdrawn: withdrawals.some((w) => w.day === day) }));
}
