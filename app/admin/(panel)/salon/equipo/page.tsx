import { TeamManager } from "@/components/admin/salon/TeamManager";
import { getTeam } from "@/lib/salon/data";
import { createClient } from "@/lib/supabase/server";

export default async function TeamPage() {
  const { workers, lines } = await getTeam(await createClient());
  return (
    <>
      <p className="adm-muted sal-intro">Cada servicio es una columna del diario, con su propio porcentaje. Al desactivar a alguien deja de aparecer en el diario, pero su historial se conserva.</p>
      <TeamManager workers={workers} lines={lines} />
    </>
  );
}
