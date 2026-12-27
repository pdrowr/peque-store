import Link from "next/link";
import { PeriodNav } from "@/components/admin/salon/PeriodNav";
import { RateCard } from "@/components/admin/salon/RateCard";
import { VisitForm, type LineOption } from "@/components/admin/salon/VisitForm";
import { VisitList } from "@/components/admin/salon/VisitList";
import { getKnownClients } from "@/lib/agenda/clientData";
import { lineTotals, owedUsd } from "@/lib/salon/calc";
import { getDayRate, getTeam, getVisits, isDayClosed } from "@/lib/salon/data";
import { isDay, today, weekStart } from "@/lib/salon/dates";
import { formatUsd, rateLabel, sum } from "@/lib/salon/money";
import { createClient } from "@/lib/supabase/server";

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia } = await searchParams;
  const now = today();
  const day = isDay(dia) && dia <= now ? dia : now;
  const supabase = await createClient();
  const [{ workers, lines }, rate, visits, locked, clients] = await Promise.all([
    getTeam(supabase),
    getDayRate(supabase, day),
    getVisits(supabase, day, day),
    isDayClosed(supabase, day),
    getKnownClients(supabase),
  ]);

  const options: LineOption[] = lines.flatMap((line) => {
    const worker = workers.find((w) => w.id === line.worker_id);
    return worker ? [{ id: line.id, name: `${worker.name} · ${line.label}`, label: line.label, active: worker.active && line.active }] : [];
  });
  const totals = rate ? lineTotals(visits, { [day]: rate.rate }) : {};
  const owed = rate ? owedUsd(visits, { [day]: rate.rate }) : 0;
  const hasTeam = options.some((o) => o.active);

  return (
    <>
      <PeriodNav mode="dia" value={day} today={now} basePath="/admin/salon" />
      {locked && <div className="adm-alert">Este día ya está cerrado en nómina. Reábrelo en <Link href={`/admin/salon/nomina?semana=${weekStart(day)}`}>Nómina</Link> para modificarlo.</div>}
      <div className="adm-two">
        <div className="adm-stack">
          {!locked && (
            <section className="adm-panel">
              <div className="adm-panel-head">
                <h2>Nueva clienta</h2>
                <a href="#sal-rate">{rate ? rateLabel(rate) : "Falta la tasa"}</a>
              </div>
              {hasTeam
                ? <VisitForm key={day} day={day} rate={rate?.rate ?? null} lines={options} clients={clients} />
                : <p className="adm-muted">Primero agrega a las personas y sus servicios en <Link href="/admin/salon/equipo">Equipo</Link>.</p>}
            </section>
          )}
          <section className="adm-panel">
            <h2>Clientas del día ({visits.length})</h2>
            <VisitList day={day} rate={rate?.rate ?? null} lines={options} clients={clients} visits={visits} locked={locked} />
          </section>
        </div>
        <div className="adm-stack">
          <RateCard key={`${day}-${rate?.rate_kind}-${rate?.rate}-${rate?.is_custom}`} day={day} current={rate} locked={locked} />
          <section className="adm-panel">
            <h2>Producción del día</h2>
            <ul className="adm-list">
              {options.filter((o) => o.active || totals[o.id]).map((o) => <li key={o.id}><span>{o.name}</span><strong>{formatUsd(totals[o.id] ?? 0)}</strong></li>)}
              <li className="sal-total"><span>Total</span><strong>{formatUsd(sum(Object.values(totals)))}</strong></li>
              {owed > 0 && <li><Link href="/admin/salon/pendientes">Pendiente de pago</Link><strong className="sal-diff">{formatUsd(owed)}</strong></li>}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
