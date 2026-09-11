import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderDeleteButton } from "@/components/admin/OrderDeleteButton";
import { OrderStatusSelect } from "@/components/admin/OrderStatusSelect";
import { USD, formatDate } from "@/lib/format";
import { toOrder, toSettings } from "@/lib/mappers";
import { SEED_SETTINGS } from "@/lib/seed-data";
import { createClient } from "@/lib/supabase/server";
import type { OrderRow } from "@/lib/types";
import { buildWhatsappUrl } from "@/lib/whatsapp";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: settingsRows }] = await Promise.all([
    supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle(),
    supabase.from("settings").select("key, value"),
  ]);
  if (!data) notFound();
  const order = toOrder(data as OrderRow);
  const settings = toSettings(settingsRows ?? [], SEED_SETTINGS);
  const customerWa = order.phone
    ? `https://wa.me/${order.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hola ${order.customerName}, te escribimos de ${settings.storeName} por tu pedido #${order.number}.`)}`
    : null;
  const resumeWa = buildWhatsappUrl(settings.whatsappNumber, settings.storeName, {
    number: order.number, customerName: order.customerName, phone: order.phone, address: order.address, city: order.city, note: order.note,
    items: order.items.map((i) => ({ name: i.name, color: i.color, size: i.size, qty: i.qty, unitPrice: i.unitPrice })),
    subtotal: order.subtotal, shipping: order.shipping, total: order.total,
  });

  return (
    <>
      <header className="adm-head">
        <h1>Pedido #{order.number}</h1>
        <OrderStatusSelect id={order.id} status={order.status} />
      </header>
      <div className="adm-two form">
        <section className="adm-panel">
          <h2>Productos</h2>
          <table className="adm-table">
            <thead><tr><th>Producto</th><th>Variante</th><th>Cant.</th><th>Precio</th><th>Total</th></tr></thead>
            <tbody>
              {order.items.map((it) => (
                <tr key={it.id}>
                  <td>{it.productId ? <Link href={`/admin/productos/${it.productId}`} className="adm-strong">{it.name}</Link> : it.name}<br /><small className="adm-muted adm-mono">{it.sku}</small></td>
                  <td><span className="ci-attr">Talla {it.size} · <i className="ci-dot" style={{ background: it.color }} /></span></td>
                  <td>{it.qty}</td>
                  <td>{USD(it.unitPrice)}</td>
                  <td>{USD(it.unitPrice * it.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="adm-totals">
            <div className="cart-line"><span>Subtotal</span><span>{USD(order.subtotal)}</span></div>
            <div className="cart-line"><span>Envío</span><span>{order.shipping === 0 ? "Gratis" : USD(order.shipping)}</span></div>
            <div className="cart-line total"><span>Total</span><span>{USD(order.total)}</span></div>
          </div>
        </section>
        <aside className="adm-stack">
          <section className="adm-panel">
            <h2>Cliente</h2>
            <dl className="adm-dl">
              <dt>Nombre</dt><dd>{order.customerName}</dd>
              {order.email && <><dt>Correo</dt><dd><a href={`mailto:${order.email}`}>{order.email}</a></dd></>}
              {order.phone && <><dt>Teléfono</dt><dd>{order.phone}</dd></>}
              {order.address && <><dt>Dirección</dt><dd>{order.address}{order.city ? `, ${order.city}` : ""}</dd></>}
              {order.note && <><dt>Nota</dt><dd>{order.note}</dd></>}
              {!order.phone && !order.email && <><dt>Contacto</dt><dd className="adm-muted">Llega por WhatsApp al confirmar</dd></>}
              <dt>Fecha</dt><dd>{formatDate(order.createdAt)}</dd>
            </dl>
            {customerWa && <a className="btn-primary wa" href={customerWa} target="_blank" rel="noopener noreferrer">Escribir al cliente</a>}
            <a className="adm-link-btn" href={resumeWa} target="_blank" rel="noopener noreferrer">Ver resumen que recibió la tienda</a>
          </section>
          <section className="adm-panel danger">
            <h2>Eliminar</h2>
            <p className="adm-muted">Borra el pedido y sus líneas. Opcionalmente devuelve las unidades al stock.</p>
            <OrderDeleteButton id={order.id} number={order.number} status={order.status} afterDelete="list" />
          </section>
          <Link href="/admin/pedidos" className="adm-back">← Todos los pedidos</Link>
        </aside>
      </div>
    </>
  );
}
