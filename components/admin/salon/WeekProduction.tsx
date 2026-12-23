import Link from "next/link";
import type { DayProduction } from "@/lib/salon/calc";
import { shortDay } from "@/lib/salon/dates";
import { formatAmount, formatUsd, sum } from "@/lib/salon/money";

const SUNDAY = 6;

export function WeekProduction({ production }: { production: DayProduction[] }) {
  const days = production.filter((p, i) => i !== SUNDAY || p.usd > 0);
  const owed = sum(days.map((d) => d.owed));
  const cell = (amount: number, format: (n: number) => string) => (amount ? format(amount) : <span className="adm-muted">—</span>);

  return (
    <section className="adm-panel">
      <h2>Producción por día</h2>
      <table className="adm-table sal-table">
        <thead><tr><th>Día</th><th>Total $</th><th>Total Bs</th>{owed > 0 && <th>Pendiente</th>}</tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td className="sal-day"><Link href={`/admin/salon?dia=${d.day}`}>{shortDay(d.day)}</Link></td>
              <td>{cell(d.usd, formatUsd)}</td>
              <td>{cell(d.ves, formatAmount)}</td>
              {owed > 0 && <td className={d.owed > 0 ? "sal-owed" : ""}>{cell(d.owed, formatUsd)}</td>}
            </tr>
          ))}
          <tr className="sal-total">
            <td>Semana</td>
            <td>{formatUsd(sum(days.map((d) => d.usd)))}</td>
            <td>{formatAmount(sum(days.map((d) => d.ves)))}</td>
            {owed > 0 && <td className="sal-owed"><Link href="/admin/salon/pendientes">{formatUsd(owed)}</Link></td>}
          </tr>
        </tbody>
      </table>
    </section>
  );
}
