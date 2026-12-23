import { weekDays } from "./dates";
import { cents, fromUsd, sum, toUsd } from "./money";
import { METHODS, type Advance, type Day, type Flow, type Line, type Method, type PayrollRow, type Visit, type Worker } from "./types";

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

export type PaymentGroup = "pago_movil" | "efectivo" | "zelle" | "punto";
export type PaidByMethod = Record<PaymentGroup, number>;

const paymentGroup = (method: Method): PaymentGroup => (method === "efectivo_usd" || method === "efectivo_bs" ? "efectivo" : method);

export function paidByMethod(visits: Visit[], rates: RateByDay): PaidByMethod {
  const paid: PaidByMethod = { pago_movil: 0, efectivo: 0, zelle: 0, punto: 0 };
  for (const visit of visits.filter((v) => !isOwed(v))) {
    for (const charge of visit.salon_charges) {
      paid[paymentGroup(visit.settled_method ?? charge.method)] += toUsd(charge.amount, charge.method, rateFor(rates, visit.day));
    }
  }
  return { pago_movil: cents(paid.pago_movil), efectivo: cents(paid.efectivo), zelle: cents(paid.zelle), punto: cents(paid.punto) };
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

export type CashSide = { income: number; outcome: number; expected: number; counted: number | null; difference: number | null };
export type CashDay = { day: string; usd: CashSide; ves: CashSide };

export function computeCash(days: string[], flows: Flow[], counts: Pick<Day, "day" | "counted_usd" | "counted_ves">[], opening: { usd: number; ves: number }): CashDay[] {
  const side = (currency: "USD" | "VES", cashMethod: "efectivo_usd" | "efectivo_bs", countedKey: "counted_usd" | "counted_ves", start: number) => {
    let balance = start;
    return days.map((day): CashSide => {
      const own = flows.filter((f) => f.day === day && f.currency === currency);
      const income = sum(own.filter((f) => f.amount > 0).map((f) => f.amount));
      const outcome = sum(own.filter((f) => f.amount < 0).map((f) => -f.amount));
      const expected = sum([balance, ...own.filter((f) => f.method === cashMethod).map((f) => f.amount)]);
      const counted = counts.find((c) => c.day === day)?.[countedKey] ?? null;
      balance = counted ?? expected;
      return { income, outcome, expected, counted, difference: counted == null ? null : sum([counted, -expected]) };
    });
  };
  const usd = side("USD", "efectivo_usd", "counted_usd", opening.usd);
  const ves = side("VES", "efectivo_bs", "counted_ves", opening.ves);
  return days.map((day, i) => ({ day, usd: usd[i], ves: ves[i] }));
}
