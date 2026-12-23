import Link from "next/link";
import { Fragment } from "react";
import { AdvancePanel, ClosePanel, ReopenButton } from "@/components/admin/salon/PayrollPanels";
import { PeriodNav } from "@/components/admin/salon/PeriodNav";
import { WeekRate } from "@/components/admin/salon/WeekRate";
import { whatsappLink } from "@/lib/agenda/messages";
import { getWeekPayroll, getWeekRate } from "@/lib/salon/data";
import { addDays, dayMonth, isDay, shortDay, today, weekDays, weekStart } from "@/lib/salon/dates";
import { payrollMessage } from "@/lib/salon/messages";
import { formatMoney, formatUsd, sum } from "@/lib/salon/money";
import { METHODS, type ClosedPayrollRow, type PayrollRow, type Worker } from "@/lib/salon/types";
import { createClient } from "@/lib/supabase/server";

const PAY_DAYS_SHOWN = 14;

function ProductionTable({ days, rows }: { days: string[]; rows: PayrollRow[] }) {
  return (
    <table className="adm-table sal-table">
      <thead><tr><th>Nombre</th>{days.map((d) => <th key={d}>{shortDay(d)}</th>)}<th>Total</th><th>Gana</th></tr></thead>
      <tbody>
        {rows.flatMap((row) => row.detail.map((line) => (
          <tr key={`${row.worker_id}-${line.label}`}>
            <td><span className="adm-strong">{row.worker_name}</span> <small className="adm-muted">{line.label}</small></td>
            {days.map((d, i) => <td key={d}>{line.days[i] ? formatUsd(line.days[i]) : <span className="adm-muted">—</span>}</td>)}
            <td><strong>{formatUsd(line.total)}</strong></td>
            <td>{line.pct > 0 ? <>{formatUsd(line.commission)} <small className="adm-muted">{line.pct}%</small></> : <span className="adm-muted">—</span>}</td>
          </tr>
        )))}
      </tbody>
    </table>
  );
}

function SendSummary({ row, phone, week, today }: { row: PayrollRow | ClosedPayrollRow; phone?: string | null; week: string; today: string }) {
  if (!phone) return <Link href="/admin/salon/equipo" aria-label={`Agregar el WhatsApp de ${row.worker_name}`}>Agregar WhatsApp</Link>;
  return <a className="btn-mini" href={whatsappLink(phone, payrollMessage(row, { week, today }))} target="_blank" rel="noreferrer" aria-label={`Enviar resumen a ${row.worker_name} por WhatsApp`}>Enviar resumen</a>;
}

type PaymentTableProps = { rows: (PayrollRow | ClosedPayrollRow)[]; owed: Record<string, number>; workers: Worker[]; week: string; today: string };

function PaymentTable({ rows, owed, workers, week, today }: PaymentTableProps) {
  const phoneOf = (id: string) => workers.find((w) => w.id === id)?.phone;
  const hasCarry = rows.some((r) => r.carry_usd < 0);
  return (
    <table className="adm-table sal-table">
      <thead><tr><th>Nombre</th><th>Comisión</th><th>Vales</th>{hasCarry && <th>Saldo anterior</th>}<th>A pagar</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <Fragment key={r.worker_id}>
            <tr>
              <td>
                <span className="adm-strong">{r.worker_name}</span>
                {owed[r.worker_id] > 0 && <small className="adm-muted sal-paid-detail">{formatUsd(owed[r.worker_id])} de su producción sin cobrar</small>}
                {"paid_amount" in r && r.paid_amount > 0 && <small className="adm-muted sal-paid-detail">{METHODS[r.pay_method].label} {formatMoney(r.paid_amount, METHODS[r.pay_method].currency)}</small>}
              </td>
              <td>{formatUsd(r.commission_usd)}</td>
              <td>{formatUsd(r.advances_usd === 0 ? 0 : -r.advances_usd)}</td>
              {hasCarry && <td>{formatUsd(r.carry_usd)}</td>}
              <td><strong>{formatUsd(r.net_usd)}</strong></td>
            </tr>
            <tr className="sal-send"><td colSpan={hasCarry ? 5 : 4}><SendSummary row={r} phone={phoneOf(r.worker_id)} week={week} today={today} /></td></tr>
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { semana } = await searchParams;
  const now = today();
  const week = weekStart(isDay(semana) && semana <= now ? semana : now);
  const supabase = await createClient();
  const [{ closed, open, owners, advances, team, owed }, rate] = await Promise.all([getWeekPayroll(supabase, week), getWeekRate(supabase, week)]);
  const rows: PayrollRow[] = closed ?? open;
  const owedTotal = sum(Object.values(owed));
  const everyone = [...owners, ...rows];
  const sunday = addDays(week, 6);
  const workedSunday = everyone.some((r) => r.detail.some((l) => l.days[6] > 0));
  const days = weekDays(week).filter((d) => d !== sunday || workedSunday);
  const pastDays = weekDays(week).filter((d) => d <= now);
  const payDays = Array.from({ length: PAY_DAYS_SHOWN }, (_, i) => addDays(week, i)).filter((d) => d <= now);

  return (
    <>
      <PeriodNav mode="semana" value={week} today={now} basePath="/admin/salon/nomina" />
      {everyone.length === 0 ? (
        <section className="adm-panel"><p className="adm-muted">Agrega a las empleadas en <Link href="/admin/salon/equipo">Equipo</Link> para calcular la nómina.</p></section>
      ) : (
        <div className="adm-stack">
          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Producción en dólares</h2><WeekRate rate={rate} /></div>
            <div className="sal-scroll"><ProductionTable days={days} rows={everyone} /></div>
            {owedTotal > 0 && <p className="adm-muted sal-gap">Incluye <strong className="sal-diff">{formatUsd(owedTotal)}</strong> de clientas que aún no pagan. <Link href="/admin/salon/pendientes">Ver pendientes</Link></p>}
          </section>
          {rows.length > 0 && (
            <section className="adm-panel">
              <div className="adm-panel-head">
                <h2>Total a pagar</h2>
                {closed && <span className="adm-status activo sal-paid">Pagada el {dayMonth(closed[0].paid_on)}</span>}
              </div>
              <div className="sal-scroll"><PaymentTable rows={rows} owed={owed} workers={team.workers} week={week} today={now} /></div>
              <p className="adm-muted sal-gap">«Enviar resumen» abre WhatsApp con el mensaje ya escrito: lo que gana cada día por servicio, los vales y el total a cobrar. No incluye el monto que pagó la clienta.</p>
              {closed && <div className="sal-gap"><ReopenButton week={week} /></div>}
            </section>
          )}
          <div className="adm-two">
            <AdvancePanel key={week} days={pastDays} workers={team.workers} advances={advances} locked={closed != null} />
            {!closed && rows.length > 0 && <ClosePanel key={`c-${week}`} week={week} rows={rows} payDays={payDays} />}
          </div>
        </div>
      )}
    </>
  );
}
