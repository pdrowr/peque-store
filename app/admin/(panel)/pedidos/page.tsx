import Link from "next/link";
import { OrderDeleteButton } from "@/components/admin/OrderDeleteButton";
import { USD, formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ORDER_STATUSES, type OrderRow } from "@/lib/types";

type Props = { searchParams: Promise<{ estado?: string; q?: string }> };

export default async function OrdersPage({ searchParams }: Props) {
  const { estado = "", q = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
  if (estado) query = query.eq("status", estado);
  if (q) query = query.or(`customer_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  const { data } = await query;
  const orders = (data ?? []) as OrderRow[];
  return (
    <>
      <header className="adm-head"><h1>Pedidos <span className="adm-count">{orders.length}</span></h1></header>
      <form className="adm-filters" method="get">
        <input name="q" defaultValue={q} placeholder="Cliente, correo o teléfono…" className="adm-input" />
        <select name="estado" defaultValue={estado} className="adm-input">
          <option value="">Todos los estados</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="btn-mini" type="submit">Filtrar</button>
        {(q || estado) && <Link href="/admin/pedidos" className="adm-link-btn">Limpiar</Link>}
      </form>
      <section className="adm-panel">
        {orders.length === 0 ? <p className="adm-muted">No hay pedidos.</p> : (
          <table className="adm-table">
            <thead><tr><th>#</th><th>Cliente</th><th>Contacto</th><th>Total</th><th>Estado</th><th>Fecha</th><th></th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/admin/pedidos/${o.id}`} className="adm-strong">#{o.number}</Link></td>
                  <td>{o.customer_name}{o.note && <><br /><small className="adm-muted">{o.note}</small></>}</td>
                  <td><small>{o.phone || o.email || <span className="adm-muted">Por WhatsApp</span>}</small></td>
                  <td>{USD(o.total)}</td>
                  <td><span className={`adm-status ${o.status}`}>{o.status}</span></td>
                  <td className="adm-muted">{formatDate(o.created_at)}</td>
                  <td><OrderDeleteButton id={o.id} number={o.number} status={o.status} compact /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
