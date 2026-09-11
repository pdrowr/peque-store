import Link from "next/link";
import { ProductImage } from "@/components/storefront/ProductImage";
import { ProductRowActions } from "@/components/admin/ProductRowActions";
import { PRODUCT_SELECT } from "@/lib/catalog";
import { CLP } from "@/lib/format";
import { toProduct } from "@/lib/mappers";
import { createClient } from "@/lib/supabase/server";
import type { ProductRow } from "@/lib/types";

type Props = { searchParams: Promise<{ q?: string; cat?: string; stock?: string; estado?: string }> };

export default async function ProductsPage({ searchParams }: Props) {
  const { q = "", cat = "", stock = "", estado = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("products").select(PRODUCT_SELECT).order("created_at", { ascending: false });
  if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%,brand.ilike.%${q}%`);
  if (cat) query = query.eq("category_id", cat);
  if (stock === "bajo") query = query.lte("stock", 5);
  if (estado === "activos") query = query.eq("active", true);
  if (estado === "inactivos") query = query.eq("active", false);
  const [{ data, error }, { data: cats }] = await Promise.all([query, supabase.from("categories").select("id, label").order("sort_order")]);
  const products = ((data ?? []) as ProductRow[]).map(toProduct);

  return (
    <>
      <header className="adm-head">
        <h1>Productos <span className="adm-count">{products.length}</span></h1>
        <Link href="/admin/productos/nuevo" className="btn-primary">+ Nuevo producto</Link>
      </header>

      <form className="adm-filters" method="get">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre, SKU o marca…" className="adm-input" />
        <select name="cat" defaultValue={cat} className="adm-input">
          <option value="">Todas las categorías</option>
          {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select name="estado" defaultValue={estado} className="adm-input">
          <option value="">Activos e inactivos</option>
          <option value="activos">Solo activos</option>
          <option value="inactivos">Solo inactivos</option>
        </select>
        <label className="adm-check"><input type="checkbox" name="stock" value="bajo" defaultChecked={stock === "bajo"} /> Stock bajo</label>
        <button className="btn-mini" type="submit">Filtrar</button>
        {(q || cat || stock || estado) && <Link href="/admin/productos" className="adm-link-btn">Limpiar</Link>}
      </form>

      {error && <div className="adm-alert">{error.message}</div>}

      <section className="adm-panel">
        {products.length === 0 ? <p className="adm-muted">No hay productos con estos filtros.</p> : (
          <table className="adm-table">
            <thead><tr><th></th><th>Producto</th><th>SKU</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className={p.active ? "" : "adm-row-off"}>
                  <td><ProductImage kind={p.kind} tone={p.tone} image={p.images[0]} style={{ width: 44, height: 48, borderRadius: 10 }} iconScale={0.8} /></td>
                  <td><Link href={`/admin/productos/${p.id}`} className="adm-strong">{p.name}</Link><br /><small className="adm-muted">{p.brand} · {p.gender}</small></td>
                  <td className="adm-mono">{p.sku}</td>
                  <td>{cats?.find((c) => c.id === p.cat)?.label ?? p.cat}</td>
                  <td>{CLP(p.price)}{p.was && <><br /><small className="adm-muted" style={{ textDecoration: "line-through" }}>{CLP(p.was)}</small></>}</td>
                  <td><span className={`adm-stock ${p.stock === 0 ? "out" : p.stock <= 5 ? "low" : ""}`}>{p.stock}</span></td>
                  <td><span className={`adm-status ${p.active ? "activo" : "inactivo"}`}>{p.active ? "Activo" : "Inactivo"}</span></td>
                  <td><ProductRowActions id={p.id} name={p.name} active={p.active} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
