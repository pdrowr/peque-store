import Link from "next/link";
import { AgendaBoard } from "@/components/admin/agenda/AgendaBoard";
import { PushToggle } from "@/components/admin/agenda/PushToggle";
import { PeriodNav } from "@/components/admin/salon/PeriodNav";
import { getClientAlerts } from "@/lib/agenda/clientData";
import { getAppointments, getConfig, getRequests, getSchedule, getServices } from "@/lib/agenda/data";
import { earliestStart } from "@/lib/agenda/time";
import { pushPublicKey } from "@/lib/push/send";
import { getTeam, isDayClosed } from "@/lib/salon/data";
import { addDays, isDay, today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ dia?: string; cita?: string }> }) {
  const { dia, cita } = await searchParams;
  const now = today();
  const day = isDay(dia) ? dia : now;
  const supabase = await createClient();
  const [{ workers, lines }, appointments, clients, requests, schedule, services, config, dayClosed] = await Promise.all([
    getTeam(supabase),
    getAppointments(supabase, day),
    getClientAlerts(supabase, day),
    getRequests(supabase),
    getSchedule(supabase, day < now ? day : now),
    getServices(supabase),
    getConfig(supabase),
    isDayClosed(supabase, day),
  ]);
  const publicKey = pushPublicKey();
  return (
    <>
      <div className="ag-top">
        <PeriodNav mode="dia" value={day} basePath="/admin/salon/agenda" />
        {day !== now && <Link href="/admin/salon/agenda" className="adm-link-btn">Ir a hoy</Link>}
        <Link href="/admin/salon/agenda/turnos" className="btn-ghost ag-turns-link">Imagen de turnos</Link>
        <Link href={`/admin/salon/agenda/nueva?dia=${day}`} className="btn-primary">Nueva cita</Link>
      </div>
      {publicKey && <PushToggle publicKey={publicKey} />}
      <AgendaBoard key={`${day}-${cita ?? ""}`} day={day} today={now} initial={cita ?? null} workers={workers} lines={lines} services={services} appointments={appointments} clients={clients} requests={requests} schedule={schedule} blocks={config.blocks} feetWorkerId={config.feet_worker_id} bookableFrom={day >= now && day <= addDays(now, config.horizon_days) ? earliestStart(day, 0) : null} dayClosed={dayClosed} />
    </>
  );
}
