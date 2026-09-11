import Link from "next/link";
import { PromoBanner } from "@/components/storefront/PromoBanner";
import { toPromo } from "@/lib/mappers";
import { createClient } from "@/lib/supabase/server";
import type { PromoRow } from "@/lib/types";

export default async function PromosPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("promos").select("*").order("grid_position");
  const promos = ((data ?? []) as PromoRow[]).map(toPromo);
  return (
    <>
      <header className="adm-head">
        <h1>Promos <span className="adm-count">{promos.length}</span></h1>
        <Link href="/admin/promos/nueva" className="btn-primary">+ Nueva promo</Link>
      </header>
      <p className="adm-muted adm-intro">Los banners aparecen en la vista &quot;New In&quot; sin filtros, en la posición indicada dentro del grid (0 = antes del primer producto).</p>
      <div className="adm-promo-grid">
        {promos.map((pr) => (
          <Link key={pr.id} href={`/admin/promos/${pr.id}`} className={`adm-promo ${pr.active ? "" : "adm-row-off"}`}>
            <PromoBanner data={pr} />
            <div className="adm-promo-meta"><span className="adm-mono">{pr.id}</span><span>Posición {pr.gridPosition}</span><span className={`adm-status ${pr.active ? "activo" : "inactivo"}`}>{pr.active ? "Activa" : "Oculta"}</span></div>
          </Link>
        ))}
        {promos.length === 0 && <p className="adm-muted">No hay promos. Crea la primera.</p>}
      </div>
    </>
  );
}
