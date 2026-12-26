import { lineTotals, owedUsd, type RateByDay } from "./calc";
import { cents, sum, toUsd } from "./money";
import type { Flow, FlowKind, Line, Visit, Worker } from "./types";

export type MonthSummary = { income: number; expenses: number; payroll: number; profit: number };

export function summarizeMonth(flows: Flow[], rates: RateByDay): MonthSummary {
  const total = (...kinds: FlowKind[]) => {
    const usd = flows.filter((f) => kinds.includes(f.kind)).map((f) => {
      if (!rates[f.day]) throw new Error(`Falta la tasa del ${f.day}`);
      return toUsd(f.amount, f.method, rates[f.day]);
    });
    return cents(usd.reduce((a, b) => a + b, 0));
  };
  const [income, expenses, payroll] = [total("cobro"), -total("gasto") || 0, -total("nomina", "vale") || 0];
  return { income, expenses, payroll, profit: sum([income, -expenses, -payroll]) };
}

export function producedByWorker(visits: Visit[], lines: Line[], rates: RateByDay): Record<string, number> {
  const totals = lineTotals(visits, rates);
  const produced: Record<string, number> = {};
  for (const line of lines) if (totals[line.id]) produced[line.worker_id] = sum([produced[line.worker_id] ?? 0, totals[line.id]]);
  return produced;
}

export type MonthData = { flows: Flow[]; visits: Visit[]; rates: RateByDay };
export type MonthReport = {
  current: MonthSummary;
  previous: MonthSummary | null;
  owed: number;
  visits: { current: number; previous: number };
  workers: { id: string; name: string; current: number; previous: number }[];
};

export function buildMonthReport(current: MonthData, previous: MonthData, { workers, lines }: { workers: Worker[]; lines: Line[] }): MonthReport {
  const [now, before] = [current, previous].map((m) => producedByWorker(m.visits, lines, m.rates));
  return {
    current: summarizeMonth(current.flows, current.rates),
    previous: previous.flows.length > 0 || previous.visits.length > 0 ? summarizeMonth(previous.flows, previous.rates) : null,
    owed: owedUsd(current.visits, current.rates),
    visits: { current: current.visits.length, previous: previous.visits.length },
    workers: workers
      .map(({ id, name }) => ({ id, name, current: now[id] ?? 0, previous: before[id] ?? 0 }))
      .filter((w) => w.current > 0 || w.previous > 0)
      .sort((a, b) => b.current - a.current),
  };
}
