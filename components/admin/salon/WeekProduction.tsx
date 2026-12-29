import Link from "next/link";
import { methodColumns, type DayProduction, type PaidByMethod } from "@/lib/salon/calc";
import { shortDay } from "@/lib/salon/dates";
import { formatAmount, formatUsd, sum } from "@/lib/salon/money";
import { METHODS } from "@/lib/salon/types";

const SUNDAY = 6;

export function WeekProduction({ production }: { production: (DayProduction & { paid: PaidByMethod })[] }) {
  const days = production.filter((p, i) => i !== SUNDAY || p.usd > 0);
  const methods = methodColumns((m) => days.some((d) => d.paid[m] > 0));
  const owed = sum(days.map((d) => d.owed));
  const mark = (label: string, amount: number) => ({ "data-label": label, "data-empty": amount === 0 || undefined });
  const cell = (amount: number, format: (n: number) => string) => (amount ? format(amount) : <span className="adm-muted">—</span>);

  return (
    <section className="adm-panel">
      <h2>Producción por día</h2>
      <div className="sal-scroll">
        <table className="adm-table sal-table sal-stack">
          <thead><tr><th>Día</th>{methods.map((m) => <th key={m}>{METHODS[m].label}</th>)}{owed > 0 && <th>Pendiente</th>}<th>Total $</th><th>Total Bs</th></tr></thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day} data-empty={d.usd === 0 || undefined}>
                <td className="sal-day"><Link href={`/admin/salon?dia=${d.day}`}>{shortDay(d.day)}</Link></td>
                {methods.map((m) => <td key={m} {...mark(METHODS[m].label, d.paid[m])}>{cell(d.paid[m], formatUsd)}</td>)}
                {owed > 0 && <td className={d.owed > 0 ? "sal-owed" : ""} {...mark("Pendiente", d.owed)}>{cell(d.owed, formatUsd)}</td>}
                <td data-label="Total $"><strong>{cell(d.usd, formatUsd)}</strong></td>
                <td data-label="Total Bs">{cell(d.ves, formatAmount)}</td>
              </tr>
            ))}
            <tr className="sal-total">
              <td>Semana</td>
              {methods.map((m) => <td key={m} data-label={METHODS[m].label}>{formatUsd(sum(days.map((d) => d.paid[m])))}</td>)}
              {owed > 0 && <td className="sal-owed" data-label="Pendiente"><Link href="/admin/salon/pendientes">{formatUsd(owed)}</Link></td>}
              <td data-label="Total $">{formatUsd(sum(days.map((d) => d.usd)))}</td>
              <td data-label="Total Bs">{formatAmount(sum(days.map((d) => d.ves)))}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="adm-muted">Cada medio de pago se muestra en dólares, también los cobrados en bolívares.</p>
    </section>
  );
}
