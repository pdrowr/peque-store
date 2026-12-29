import Link from "next/link";
import { getMonthReport } from "@/lib/salon/data";
import { addMonths, isMonth, monthName, monthOf, monthOnly, today } from "@/lib/salon/dates";
import { formatUsd, sum } from "@/lib/salon/money";
import { createClient } from "@/lib/supabase/server";

function Change({ current, previous }: { current: number; previous: number }) {
  const difference = sum([current, -previous]);
  if (difference === 0) return "Igual";
  return (
    <>
      {difference > 0 && "+"}{formatUsd(difference)}
      {previous > 0 && <small className="adm-muted">{difference > 0 ? "+" : "−"}{Math.round((Math.abs(difference) / previous) * 100)}%</small>}
    </>
  );
}

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const thisMonth = monthOf(today());
  const month = isMonth(mes) && mes <= thisMonth ? mes : thisMonth;
  const before = addMonths(month, -1);
  const { current, previous, owed, visits, workers } = await getMonthReport(await createClient(), month);
  const href = (m: string) => `/admin/salon/reporte?mes=${m}`;
  const rows = [
    { label: "Ingresos", note: `${visits.current} ${visits.current === 1 ? "servicio registrado" : "servicios registrados"} en el Diario`, now: current.income, then: previous?.income },
    { label: "Gastos", now: current.expenses, then: previous?.expenses },
    { label: "Nómina", note: "Pagos de nómina y vales", now: current.payroll, then: previous?.payroll },
  ];
  const produced = { now: sum(workers.map((w) => w.current)), then: sum(workers.map((w) => w.previous)) };
  const columns = (label: string) => <thead><tr><th>{label}</th><th>{monthOnly(`${month}-01`)}</th>{previous && <><th>{monthOnly(`${before}-01`)}</th><th>Cambio</th></>}</tr></thead>;
  const cells = (now: number, then: number | undefined) => <><td data-label={monthOnly(`${month}-01`)}>{formatUsd(now)}</td>{previous && <><td data-label={monthOnly(`${before}-01`)}>{formatUsd(then ?? 0)}</td><td data-label="Cambio"><Change current={now} previous={then ?? 0} /></td></>}</>;

  return (
    <>
      <div className="sal-period">
        <Link href={href(before)} className="btn-mini ghost" aria-label="mes anterior">←</Link>
        <span className="sal-period-label"><span>{monthName(month)}</span></span>
        {month < thisMonth
          ? <Link href={href(addMonths(month, 1))} className="btn-mini ghost" aria-label="mes siguiente">→</Link>
          : <button type="button" className="btn-mini ghost" disabled aria-label="mes siguiente">→</button>}
      </div>
      <div className="adm-stack">
        <section className="adm-panel">
          <h2>Resumen del mes</h2>
          {month === thisMonth && previous && <p className="adm-muted">Este mes no ha terminado y se compara con el anterior completo.</p>}
          <div className="sal-scroll">
            <table className={`adm-table sal-table rp-table ${previous ? "sal-stack" : ""}`}>
              {columns("Concepto")}
              <tbody>
                {rows.map((r) => <tr key={r.label}><td>{r.label}{r.note && <small className="adm-muted">{r.note}</small>}</td>{cells(r.now, r.then)}</tr>)}
                <tr className="sal-total"><td>Ganancia</td>{cells(current.profit, previous?.profit)}</tr>
              </tbody>
            </table>
          </div>
          {!previous && <p className="adm-muted">No hay registros de {monthName(before)} para comparar.</p>}
          {owed > 0 && <p className="sal-diff">Faltan por cobrar {formatUsd(owed)} de servicios de este mes. No están en los ingresos. <Link href="/admin/salon/pendientes">Ver pendientes</Link></p>}
          <p className="adm-muted">Cada monto cuenta en el mes en que se cobró o se pagó. Los bolívares se convierten con la tasa de su día.</p>
        </section>
        <section className="adm-panel">
          <h2>Producido por persona</h2>
          {workers.length === 0 ? <p className="adm-muted">No hay servicios registrados este mes.</p> : (
            <div className="sal-scroll">
              <table className={`adm-table sal-table rp-table ${previous ? "sal-stack" : ""}`}>
                {columns("Persona")}
                <tbody>
                  {workers.map((w) => <tr key={w.id}><td>{w.name}</td>{cells(w.current, w.previous)}</tr>)}
                  <tr className="sal-total"><td>Total</td>{cells(produced.now, produced.then)}</tr>
                </tbody>
              </table>
            </div>
          )}
          <p className="adm-muted">Es el valor de los servicios hechos en el mes, incluidos los pendientes de pago, antes de descontar la comisión.</p>
        </section>
      </div>
    </>
  );
}
