import Link from "next/link";
import { CLP, formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { OrderRow } from "@/lib/types";

export default async function AdminHome() {
  const supabase = await createClient();
  const [products, active, lowStock, orders, pending, recent] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("products").select("id, name, stock, sku").lte("stock", 5).eq("active", true).order("stock").limit(6),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(6),
  ]);

  const cards = [
    { label: "Productos", value: products.count ?? 0, sub: `${active.count ?? 0} activos`, tone: "#E7DAF7", href: "/admin/productos" },
    { label: "Pedidos", value: orders.count ?? 0, sub: `${pending.count ?? 0} pendientes`, tone: "#BDEAF2", href: "/admin/pedidos" },
    { label: "Stock bajo", value: lowStock.data?.length ?? 0, sub: "5 unidades o menos", tone: "#FBE08A", href: "/admin/productos?stock=bajo" },
  ];

  return (
    <>
      <header className="adm-head">
        <h1>Resumen</h1>
        <Link href="/admin/productos/nuevo" className="btn-primary">+ Nuevo producto</Link>
      </header>

      <div className="adm-cards">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="adm-card" style={{ background: c.tone }}>
            <span className="adm-card-label">{c.label}</span>
            <span className="adm-card-value">{c.value}</span>
            <span className="adm-card-sub">{c.sub}</span>
          </Link>
        ))}
      </div>

      <div className="adm-two">
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Últimos pedidos</h2><Link href="/admin/pedidos">Ver todos</Link></div>
          {(recent.data ?? []).length === 0 ? <p className="adm-muted">Aún no hay pedidos.</p> : (
            <table className="adm-table">
              <thead><tr><th>#</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Fecha</th></tr></thead>
              <tbody>
                {((recent.data ?? []) as OrderRow[]).map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/admin/pedidos/${o.id}`}>#{o.number}</Link></td>
                    <td>{o.customer_name}</td>
                    <td>{CLP(o.total)}</td>
                    <td><span className={`adm-status ${o.status}`}>{o.status}</span></td>
                    <td className="adm-muted">{formatDate(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Stock bajo</h2></div>
          {(lowStock.data ?? []).length === 0 ? <p className="adm-muted">Todo con stock suficiente.</p> : (
            <ul className="adm-list">
              {(lowStock.data ?? []).map((p) => (
                <li key={p.id}><Link href={`/admin/productos/${p.id}`}>{p.name}</Link><span className={`adm-stock ${p.stock === 0 ? "out" : "low"}`}>{p.stock} u.</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
