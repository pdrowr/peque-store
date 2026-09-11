import { publicImageUrl } from "./supabase/env";
import type { Category, CategoryRow, Order, OrderRow, Product, ProductRow, Promo, PromoRow, Settings } from "./types";

export const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  sku: r.sku,
  name: r.name,
  brand: r.brand,
  gender: r.gender,
  cat: r.category_id,
  kind: r.icon_kind,
  price: r.price,
  was: r.was,
  tone: r.tone,
  badge: r.badge,
  colors: r.colors ?? [],
  sizes: r.sizes ?? [],
  rating: Number(r.rating),
  reviews: r.reviews,
  stock: r.stock,
  desc: r.description ?? "",
  images: (r.product_images ?? [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((i) => publicImageUrl(i.storage_path)),
  active: r.active,
});

export const toCategory = (r: CategoryRow): Category => ({
  id: r.id,
  label: r.label,
  kind: r.icon_kind,
  sortOrder: r.sort_order,
  active: r.active,
});

export const toPromo = (r: PromoRow): Promo => ({
  id: r.id,
  title: r.title,
  sub: r.subtitle,
  bg: r.bg,
  fg: r.fg,
  kind: r.icon_kind,
  bolts: r.bolts,
  gridPosition: r.grid_position,
  active: r.active,
});

export const toSettings = (rows: { key: string; value: string }[], fallback: Settings): Settings => {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    storeName: map.store_name ?? fallback.storeName,
    whatsappNumber: map.whatsapp_number ?? fallback.whatsappNumber,
    shippingCost: Number(map.shipping_cost ?? fallback.shippingCost),
    freeShippingFrom: Number(map.free_shipping_from ?? fallback.freeShippingFrom),
  };
};

export const toOrder = (r: OrderRow): Order => ({
  id: r.id,
  number: r.number,
  customerName: r.customer_name,
  email: r.email,
  phone: r.phone,
  address: r.address,
  city: r.city,
  note: r.note,
  subtotal: r.subtotal,
  shipping: r.shipping,
  total: r.total,
  status: r.status,
  createdAt: r.created_at,
  items: (r.order_items ?? []).map((i) => ({
    id: i.id,
    productId: i.product_id,
    name: i.name,
    sku: i.sku,
    color: i.color,
    size: i.size,
    qty: i.qty,
    unitPrice: i.unit_price,
  })),
});
