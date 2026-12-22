import Link from "next/link";
import { SettleVisit, UndoSettlement } from "@/components/admin/salon/SettleVisit";
import { visitUsd } from "@/lib/salon/calc";
import { getDayRate, getPendingReport, getTeam } from "@/lib/salon/data";
import { dayMonth, daysBetween, today } from "@/lib/salon/dates";
import { cents, formatMoney, formatUsd, formatVes, rateLabel, sum } from "@/lib/salon/money";
import { METHODS, type Visit } from "@/lib/salon/types";
import { createClient } from "@/lib/supabase/server";

const waiting = (days: number) => (days === 0 ? "hoy" : days === 1 ? "hace 1 día" : `hace ${days} días`);

export default async function PendingPage() {
  const supabase = await createClient();
  const now = today();
  const [{ owed, settled, rates }, { workers, lines }, rate] = await Promise.all([getPendingReport(supabase), getTeam(supabase), getDayRate(supabase, now)]);

  const servicesOf = (visit: Visit) =>
    [...new Set(visit.salon_charges.map((c) => c.line_id))].flatMap((id) => {
      const line = lines.find((l) => l.id === id);
      return line ? [`${workers.find((w) => w.id === line.worker_id)?.name} · ${line.label}`] : [];
    }).join(", ");
  const total = sum(owed.map((v) => visitUsd(v, rates)));

  return (
    <div className="adm-stack">
      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Pendientes de pago ({owed.length})</h2>{rate && <Link href="/admin/salon">{rateLabel(rate)}</Link>}</div>
        {owed.length === 0 ? <p className="adm-muted">Ninguna clienta debe. Para anotar una deuda, marca “Queda pendiente de pago” al registrarla en el Diario.</p> : (
          <>
            <p className="sal-owed-total"><strong>{formatUsd(total)}</strong>{rate && <span className="adm-muted"> · {formatVes(cents(total * rate.rate))} a la tasa actual</span>}</p>
            <ul className="adm-list sal-gap">
              {owed.map((v) => {
                const debt = visitUsd(v, rates);
                return (
                  <li key={v.id}>
                    <span className="sal-item">
                      <Link className="adm-strong" href={`/admin/salon?dia=${v.day}`}>{v.description}</Link>
                      <small className="adm-muted">{dayMonth(v.day)} ({waiting(daysBetween(v.day, now))}) · {servicesOf(v)}</small>
                    </span>
                    <strong>{formatUsd(debt)}</strong>
                    <SettleVisit id={v.id} name={v.description} serviceDay={v.day} debtUsd={debt} rate={rate?.rate ?? null} />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
      {settled.length > 0 && (
        <section className="adm-panel">
          <h2>Últimas deudas pagadas</h2>
          <ul className="adm-list">
            {settled.map((v) => (
              <li key={v.id}>
                <span className="sal-item">
                  <span className="adm-strong">{v.description}</span>
                  <small className="adm-muted">Servicio {dayMonth(v.day)} · pagó {dayMonth(v.settled_on!)} · {METHODS[v.settled_method!].label}</small>
                </span>
                <strong>{formatMoney(v.settled_amount!, METHODS[v.settled_method!].currency)}</strong>
                <UndoSettlement id={v.id} name={v.description} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
