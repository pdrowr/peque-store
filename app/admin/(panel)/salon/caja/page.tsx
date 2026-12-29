import Link from "next/link";
import { CashCountPanel, ExpensePanel } from "@/components/admin/salon/CashForms";
import { PeriodNav } from "@/components/admin/salon/PeriodNav";
import { WeekProduction } from "@/components/admin/salon/WeekProduction";
import { WeekRate } from "@/components/admin/salon/WeekRate";
import { computeCash, methodColumns, splitAtClosing } from "@/lib/salon/calc";
import { getWeekCash, getWeekRate } from "@/lib/salon/data";
import { dayMonth, isDay, today, weekStart } from "@/lib/salon/dates";
import { formatUsd, formatVes, sum } from "@/lib/salon/money";
import { METHODS, type Currency, type Flow, type FlowKind, type Method } from "@/lib/salon/types";
import { createClient } from "@/lib/supabase/server";

const ROWS: { kind: FlowKind; label: string }[] = [
  { kind: "cobro", label: "Ingresos" },
  { kind: "gasto", label: "Gastos" },
  { kind: "vale", label: "Vales" },
  { kind: "nomina", label: "Nómina pagada" },
];

const CURRENCIES: { currency: Currency; label: string }[] = [
  { currency: "VES", label: "Total Bs" },
  { currency: "USD", label: "Total $" },
];

const formatIn = (currency: Currency, amount: number) => (currency === "VES" ? formatVes(amount) : formatUsd(amount));

function SummaryRow({ label, flows, methods, isNet }: { label: string; flows: Flow[]; methods: Method[]; isNet?: boolean }) {
  const columns = [
    ...methods.map((m) => ({ key: m, label: METHODS[m].label, currency: METHODS[m].currency, isTotal: false, own: flows.filter((f) => f.method === m) })),
    ...CURRENCIES.map((c) => ({ key: c.currency, ...c, isTotal: true, own: flows.filter((f) => f.currency === c.currency) })),
  ];
  return (
    <tr className={isNet ? "sal-total" : undefined} data-empty={(!isNet && flows.length === 0) || undefined}>
      <td>{label}</td>
      {columns.map(({ key, label: column, currency, isTotal, own }) => {
        const amount = sum(own.map((f) => f.amount));
        const text = amount || isNet ? formatIn(currency, amount) : <span className="adm-muted">—</span>;
        return <td key={key} data-label={column} data-empty={(!isNet && amount === 0) || undefined}>{isTotal ? <strong>{text}</strong> : text}</td>;
      })}
    </tr>
  );
}

function SummaryTable({ flows }: { flows: Flow[] }) {
  const methods = methodColumns((m) => flows.some((f) => f.method === m));
  return (
    <div className="sal-scroll">
      <table className="adm-table sal-table sal-stack sal-summary">
        <thead><tr><th />{methods.map((m) => <th key={m}>{METHODS[m].label}</th>)}{CURRENCIES.map((c) => <th key={c.currency}>{c.label}</th>)}</tr></thead>
        <tbody>
          {ROWS.map((row) => <SummaryRow key={row.kind} label={row.label} methods={methods} flows={flows.filter((f) => f.kind === row.kind)} />)}
          <SummaryRow label="Queda" methods={methods} flows={flows} isNet />
        </tbody>
      </table>
    </div>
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
