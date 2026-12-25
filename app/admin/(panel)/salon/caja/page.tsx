import Link from "next/link";
import { CashCountPanel, ExpensePanel } from "@/components/admin/salon/CashForms";
import { PeriodNav } from "@/components/admin/salon/PeriodNav";
import { WeekProduction } from "@/components/admin/salon/WeekProduction";
import { WeekRate } from "@/components/admin/salon/WeekRate";
import { computeCash, splitAtClosing } from "@/lib/salon/calc";
import { getWeekCash, getWeekRate } from "@/lib/salon/data";
import { dayMonth, isDay, today, weekStart } from "@/lib/salon/dates";
import { formatUsd, formatVes, sum } from "@/lib/salon/money";
import type { Currency, Flow, FlowKind } from "@/lib/salon/types";
import { createClient } from "@/lib/supabase/server";

const OUTCOMES: { kind: FlowKind; label: string }[] = [
  { kind: "gasto", label: "Gastos" },
  { kind: "vale", label: "Vales" },
  { kind: "nomina", label: "Nómina pagada" },
];

function SummaryTable({ flows }: { flows: Flow[] }) {
  const total = (currency: Currency, kind: FlowKind) => sum(flows.filter((f) => f.currency === currency && f.kind === kind).map((f) => f.amount));
  const net = (currency: Currency) => sum(flows.filter((f) => f.currency === currency).map((f) => f.amount));
  return (
    <table className="adm-table sal-table sal-summary">
      <thead><tr><th /><th>Bs</th><th>$</th></tr></thead>
      <tbody>
        <tr><td>Ingresos</td><td>{formatVes(total("VES", "cobro"))}</td><td>{formatUsd(total("USD", "cobro"))}</td></tr>
        {OUTCOMES.map((o) => <tr key={o.kind}><td>{o.label}</td><td>{formatVes(total("VES", o.kind))}</td><td>{formatUsd(total("USD", o.kind))}</td></tr>)}
        <tr className="sal-total"><td>Queda</td><td>{formatVes(net("VES"))}</td><td>{formatUsd(net("USD"))}</td></tr>
      </tbody>
    </table>
  );
}

export default async function CashPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { semana } = await searchParams;
  const now = today();
  const week = weekStart(isDay(semana) && semana <= now ? semana : now);
  const supabase = await createClient();
  const [{ days, flows, counts, opening, expenses, production, closing, withdrawals }, rate] = await Promise.all([getWeekCash(supabase, week), getWeekRate(supabase, week)]);
  const past = days.filter((d) => d <= now);
  const cash = computeCash(past, flows, counts, opening, withdrawals);

  const owed = sum(production.map((p) => p.owed));

  const split = closing && week === weekStart(now) ? splitAtClosing(flows, expenses, closing) : null;

  return (
    <>
      <PeriodNav mode="semana" value={week} today={now} basePath="/admin/salon/caja" />
      <div className="adm-stack">
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Resumen de la semana</h2><WeekRate rate={rate} /></div>
          <SummaryTable flows={split?.since ?? flows} />
          {split && closing && (
            <details className="sal-closing">
              <summary>{`Pagada hasta el ${dayMonth(closing.paid_through)} Ver`} totales del cierre</summary>
              <SummaryTable flows={split.closing} />
            </details>
          )}
          {owed > 0 && <p className="adm-muted sal-gap">No incluye <strong className="sal-diff">{formatUsd(owed)}</strong> de clientas de esta semana que aún no pagan. <Link href="/admin/salon/pendientes">Ver pendientes</Link></p>}
        </section>
        <WeekProduction production={production} />
        <div className="adm-two">
          <ExpensePanel key={`g-${week}`} days={past} expenses={expenses} />
          <CashCountPanel key={`c-${week}`} cash={cash} />
        </div>
      </div>
    </>
  );
}
