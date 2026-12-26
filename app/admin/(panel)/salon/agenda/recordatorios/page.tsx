import Link from "next/link";
import { Reminders } from "@/components/admin/agenda/Reminders";
import { PeriodNav } from "@/components/admin/salon/PeriodNav";
import { remindersOf } from "@/lib/agenda/clients";
import { getAppointments } from "@/lib/agenda/data";
import { oncePerVisit } from "@/lib/agenda/visit";
import { getTeam } from "@/lib/salon/data";
import { addDays, isDay, today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";

export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia } = await searchParams;
  const now = today();
  const tomorrow = addDays(now, 1);
  const day = isDay(dia) && dia >= now ? dia : tomorrow;
  const supabase = await createClient();
  const [{ workers }, appointments] = await Promise.all([getTeam(supabase), getAppointments(supabase, day)]);
  const reminders = remindersOf(appointments, (id) => workers.find((w) => w.id === id)?.name ?? "—");
  const waiting = oncePerVisit(appointments.filter((a) => a.status === "pending")).length;
  const missing = reminders.filter((r) => r.client_phone && !r.reminded).length;
  const unreachable = reminders.filter((r) => !r.client_phone).length;
  const progress = [missing > 0 ? `${missing} por avisar` : unreachable < reminders.length && "Todas avisadas", unreachable > 0 && `${unreachable} sin WhatsApp`].filter(Boolean).join(" · ");
  const when = day === tomorrow ? "Citas de mañana" : day === now ? "Citas de hoy" : "Citas de ese día";

  return (
    <>
      <div className="ag-top">
        <PeriodNav mode="dia" value={day} basePath="/admin/salon/agenda/recordatorios" />
        {day !== tomorrow && <Link href="/admin/salon/agenda/recordatorios" className="adm-link-btn">Ir a mañana</Link>}
      </div>
      <section className="adm-panel">
        <div className="adm-panel-head"><h2>{when} ({reminders.length})</h2>{reminders.length > 0 && <span className="adm-muted">{progress}</span>}</div>
        {waiting > 0 && <p className="adm-muted">Hay {waiting === 1 ? "1 solicitud" : `${waiting} solicitudes`} por aprobar para este día. <Link href={`/admin/salon/agenda?dia=${day}`}>Ver en Citas</Link></p>}
        {reminders.length === 0 ? <p className="adm-muted">No hay citas confirmadas para este día.</p> : <Reminders reminders={reminders} today={now} />}
      </section>
    </>
  );
}
