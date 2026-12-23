import Link from "next/link";
import type { DayProduction } from "@/lib/salon/calc";
import { shortDay } from "@/lib/salon/dates";
import { formatAmount, formatUsd, sum } from "@/lib/salon/money";
import type { Line, Worker } from "@/lib/salon/types";

const SUNDAY = 6;

type Props = { production: DayProduction[]; team: { workers: Worker[]; lines: Line[] } };

export function WeekProduction({ production, team }: Props) {
  const days = production.filter((p, i) => i !== SUNDAY || p.usd > 0);
  const lines = team.workers.flatMap((worker) =>
    team.lines
      .filter((line) => line.worker_id === worker.id && ((worker.active && line.active) || days.some((d) => d.byLine[line.id])))
      .map((line) => ({ id: line.id, worker: worker.name, label: line.label }))
  );
  const row = (pick: (day: DayProduction) => number, format: (n: number) => string) => (
    <>
      {days.map((d) => <td key={d.day}>{pick(d) ? format(pick(d)) : <span className="adm-muted">—</span>}</td>)}
      <td><strong>{format(sum(days.map(pick)))}</strong></td>
    </>
  );

  return (
    <section className="adm-panel">
      <h2>Producción por día</h2>
      <div className="sal-scroll">
        <table className="adm-table sal-table">
          <thead><tr><th>Servicio</th>{days.map((d) => <th key={d.day}><Link href={`/admin/salon?dia=${d.day}`}>{shortDay(d.day)}</Link></th>)}<th>Semana</th></tr></thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id}>
                <td><span className="adm-strong">{line.worker}</span> <small className="adm-muted">{line.label}</small></td>
                {row((d) => d.byLine[line.id] ?? 0, formatUsd)}
              </tr>
            ))}
            <tr className="sal-total"><td>Total $</td>{row((d) => d.usd, formatUsd)}</tr>
            <tr className="sal-total-ves"><td>Total Bs</td>{row((d) => d.ves, formatAmount)}</tr>
            {days.some((d) => d.owed > 0) && <tr className="sal-owed"><td><Link href="/admin/salon/pendientes">Pendiente de pago</Link></td>{row((d) => d.owed, formatUsd)}</tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
