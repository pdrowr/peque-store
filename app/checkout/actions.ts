"use server";

import { z } from "zod";
import { toSettings } from "@/lib/mappers";
import { SEED_SETTINGS } from "@/lib/seed-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase, supabaseServiceKey } from "@/lib/supabase/env";
import { buildWhatsappUrl } from "@/lib/whatsapp";

const schema = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160),
    phone: z.string().trim().min(8).max(30),
    addr: z.string().trim().min(3).max(200),
    city: z.string().trim().min(2).max(80),
    note: z.string().trim().max(500).optional().default(""),
  }),
  items: z.array(z.object({
    productId: z.string().min(1),
    color: z.string().max(40),
    size: z.string().max(20),
    qty: z.number().int().min(1).max(50),
  })).min(1).max(50),
});

export type PlaceOrderInput = z.infer<typeof schema>;

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderNumber: number; whatsappUrl: string; total: number }
  | { ok: false; error: string };

type PlacedRow = {
  order_id: string;
  order_number: number;
  subtotal: number;
  shipping: number;
  total: number;
  items: { name: string; color: string; size: string; qty: number; unit_price: number }[];
};

export async function placeOrder(raw: PlaceOrderInput): Promise<PlaceOrderResult> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Revisa los datos del formulario." };
  const { customer, items } = parsed.data;

  if (!hasSupabase() || !supabaseServiceKey) {
    return { ok: false, error: "La tienda aún no está conectada a la base de datos. Configura Supabase para recibir pedidos." };
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_customer: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.addr,
      city: customer.city,
      note: customer.note || null,
    },
    p_items: items.map((it) => ({ product_id: it.productId, color: it.color, size: it.size, qty: it.qty })),
  });

  if (error) {
    console.error("place_order failed:", error.message);
    const friendly = error.message.includes("stock")
      ? "Uno de los productos ya no tiene stock suficiente. Revisa tu carrito."
      : "No pudimos guardar el pedido. Inténtalo de nuevo.";
    return { ok: false, error: friendly };
  }

  const placed = data as PlacedRow;
  const { data: settingsRows } = await supabase.from("settings").select("key, value");
  const settings = toSettings(settingsRows ?? [], SEED_SETTINGS);

  const whatsappUrl = buildWhatsappUrl(settings.whatsappNumber, settings.storeName, {
    number: placed.order_number,
    customerName: customer.name,
    phone: customer.phone,
    address: customer.addr,
    city: customer.city,
    note: customer.note,
    items: placed.items.map((i) => ({ name: i.name, color: i.color, size: i.size, qty: i.qty, unitPrice: i.unit_price })),
    subtotal: placed.subtotal,
    shipping: placed.shipping,
    total: placed.total,
  });

  return { ok: true, orderId: placed.order_id, orderNumber: placed.order_number, whatsappUrl, total: placed.total };
}
