import { createClient } from "@supabase/supabase-js";
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_PROMOS, SEED_SETTINGS } from "../lib/seed-data";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function run() {
  const categories = await supabase.from("categories").upsert(
    SEED_CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon_kind: c.kind, sort_order: c.sortOrder, active: c.active }))
  );
  if (categories.error) throw categories.error;

  const products = await supabase.from("products").upsert(
    SEED_PRODUCTS.map((p) => ({
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      gender: p.gender,
      category_id: p.cat,
      icon_kind: p.kind,
      price: p.price,
      was: p.was,
      tone: p.tone,
      badge: p.badge,
      colors: p.colors,
      sizes: p.sizes,
      rating: p.rating,
      reviews: p.reviews,
      stock: p.stock,
      description: p.desc,
      active: true,
    })),
    { onConflict: "sku" }
  );
  if (products.error) throw products.error;

  const promos = await supabase.from("promos").upsert(
    SEED_PROMOS.map((pr) => ({
      id: pr.id,
      title: pr.title,
      subtitle: pr.sub,
      bg: pr.bg,
      fg: pr.fg,
      icon_kind: pr.kind,
      bolts: pr.bolts,
      grid_position: pr.gridPosition,
      active: pr.active,
    }))
  );
  if (promos.error) throw promos.error;

  const settings = await supabase.from("settings").upsert([
    { key: "store_name", value: SEED_SETTINGS.storeName },
    { key: "whatsapp_number", value: SEED_SETTINGS.whatsappNumber },
    { key: "shipping_cost", value: String(SEED_SETTINGS.shippingCost) },
    { key: "free_shipping_from", value: String(SEED_SETTINGS.freeShippingFrom) },
  ]);
  if (settings.error) throw settings.error;

  console.log(`Seed listo: ${SEED_CATEGORIES.length} categorías, ${SEED_PRODUCTS.length} productos, ${SEED_PROMOS.length} promos.`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
