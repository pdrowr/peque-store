import Link from "next/link";
import type { DayProduction, PaidByMethod, PaymentGroup } from "@/lib/salon/calc";
import { shortDay } from "@/lib/salon/dates";
import { formatAmount, formatUsd, sum } from "@/lib/salon/money";

const SUNDAY = 6;

const GROUPS: { key: PaymentGroup; label: string; always: boolean }[] = [
  { key: "pago_movil", label: "Pago móvil", always: true },
  { key: "efectivo", label: "Efectivo", always: true },
  { key: "zelle", label: "Zelle", always: false },
  { key: "punto", label: "Punto", always: false },
];

export function WeekProduction({ production }: { production: (DayProduction & { paid: PaidByMethod })[] }) {
  const days = production.filter((p, i) => i !== SUNDAY || p.usd > 0);
  const groups = GROUPS.filter((g) => g.always || days.some((d) => d.paid[g.key] > 0));
  const owed = sum(days.map((d) => d.owed));
  const cell = (amount: number, format: (n: number) => string) => (amount ? format(amount) : <span className="adm-muted">—</span>);

  return (
    <section className="adm-panel">
      <h2>Producción por día</h2>
      <div className="sal-scroll">
        <table className="adm-table sal-table">
          <thead><tr><th>Día</th>{groups.map((g) => <th key={g.key}>{g.label}</th>)}{owed > 0 && <th>Pendiente</th>}<th>Total $</th><th>Total Bs</th></tr></thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <td className="sal-day"><Link href={`/admin/salon?dia=${d.day}`}>{shortDay(d.day)}</Link></td>
                {groups.map((g) => <td key={g.key}>{cell(d.paid[g.key], formatUsd)}</td>)}
                {owed > 0 && <td className={d.owed > 0 ? "sal-owed" : ""}>{cell(d.owed, formatUsd)}</td>}
                <td><strong>{cell(d.usd, formatUsd)}</strong></td>
                <td>{cell(d.ves, formatAmount)}</td>
              </tr>
            ))}
            <tr className="sal-total">
              <td>Semana</td>
              {groups.map((g) => <td key={g.key}>{formatUsd(sum(days.map((d) => d.paid[g.key])))}</td>)}
              {owed > 0 && <td className="sal-owed"><Link href="/admin/salon/pendientes">{formatUsd(owed)}</Link></td>}
              <td>{formatUsd(sum(days.map((d) => d.usd)))}</td>
              <td>{formatAmount(sum(days.map((d) => d.ves)))}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
