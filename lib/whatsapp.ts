import { CLP } from "./format";

type WaItem = { name: string; color: string; size: string; qty: number; unitPrice: number };
type WaOrder = {
  number: number;
  customerName: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  note?: string | null;
  items: WaItem[];
  subtotal: number;
  shipping: number;
  total: number;
};

export function buildWhatsappUrl(storeNumber: string, storeName: string, order: WaOrder) {
  const lines = [
    `Hola ${storeName}! Quiero confirmar mi pedido *#${order.number}*`,
    "",
    ...order.items.map(
      (it) => `• ${it.qty} × ${it.name} (talla ${it.size}, color ${it.color}) · ${CLP(it.unitPrice * it.qty)}`
    ),
    "",
    `Subtotal: ${CLP(order.subtotal)}`,
    `Envío: ${order.shipping === 0 ? "Gratis" : CLP(order.shipping)}`,
    `*Total: ${CLP(order.total)}*`,
    "",
    `Nombre: ${order.customerName}`,
  ];
  if (order.phone) lines.push(`Teléfono: ${order.phone}`);
  if (order.address) lines.push(`Dirección: ${order.address}${order.city ? `, ${order.city}` : ""}`);
  if (order.note) lines.push(`Nota: ${order.note}`);
  const digits = storeNumber.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}
