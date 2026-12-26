import Link from "next/link";
import { BlocksPanel } from "@/components/admin/agenda/BlocksPanel";
import { ConfigForm } from "@/components/admin/agenda/ConfigForm";
import { ExceptionsPanel } from "@/components/admin/agenda/ExceptionsPanel";
import { WorkerSchedule } from "@/components/admin/agenda/WorkerSchedule";
import { getConfig, getSchedule } from "@/lib/agenda/data";
import { startsOf } from "@/lib/agenda/slots";
import { getTeam } from "@/lib/salon/data";
import { today } from "@/lib/salon/dates";
import { createClient } from "@/lib/supabase/server";

export default async function SchedulePage() {
  const supabase = await createClient();
  const now = today();
  const [{ workers }, { hours, exceptions }, config] = await Promise.all([getTeam(supabase), getSchedule(supabase, now), getConfig(supabase)]);
  const team = workers
    .filter((w) => w.active)
    .map((w) => ({ id: w.id, name: w.name, minutes: w.visit_minutes ?? null, week: Array.from({ length: 7 }, (_, i) => startsOf(hours.find((h) => h.worker_id === w.id && h.weekday === i + 1)?.shifts ?? [])) }));

  if (team.length === 0) return <p className="adm-muted">Primero agrega a las personas en <Link href="/admin/salon/equipo">Equipo</Link>.</p>;
  return (
    <div className="adm-two">
      <div className="adm-stack">
        {team.map((member) => <WorkerSchedule key={`${member.id}-${JSON.stringify(member.week)}`} blocks={config.blocks} salonMinutes={config.visit_minutes} member={member} others={team.filter((t) => t.id !== member.id && t.week.some((d) => d.length > 0))} />)}
      </div>
      <div className="adm-stack">
        <BlocksPanel config={config} />
        <ConfigForm config={config} team={team} />
        <ExceptionsPanel blocks={config.blocks} team={team} exceptions={exceptions} today={now} />
      </div>
    </div>
  );
}
