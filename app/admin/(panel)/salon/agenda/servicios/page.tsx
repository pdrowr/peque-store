import Link from "next/link";
import { ServicesManager } from "@/components/admin/agenda/ServicesManager";
import { getServices } from "@/lib/agenda/data";
import { getTeam } from "@/lib/salon/data";
import { createClient } from "@/lib/supabase/server";

export default async function ServicesPage() {
  const supabase = await createClient();
  const [{ workers, lines }, services] = await Promise.all([getTeam(supabase), getServices(supabase)]);
  const team = workers
    .filter((w) => w.active)
    .map((w) => ({ id: w.id, name: w.name, lines: lines.filter((l) => l.worker_id === w.id && l.active).map(({ id, label }) => ({ id, label })) }))
    .filter((w) => w.lines.length > 0);
  if (team.length === 0) return <p className="adm-muted">Primero agrega a las personas y sus columnas en <Link href="/admin/salon/equipo">Equipo</Link>.</p>;
  return <ServicesManager team={team} services={services} />;
}
