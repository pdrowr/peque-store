import { toCategory, toProduct, toPromo, toSettings } from "./mappers";
import { SEED_CATEGORIES, SEED_PROMOS, SEED_SETTINGS, seedProducts } from "./seed-data";
import { hasSupabase } from "./supabase/env";
import { createClient } from "./supabase/server";
import type { Catalog, CategoryRow, ProductRow, PromoRow } from "./types";

export const PRODUCT_SELECT = "*, product_images(storage_path, sort_order)";

const seedCatalog = (): Catalog => ({
  products: seedProducts(),
  categories: SEED_CATEGORIES,
  promos: SEED_PROMOS,
  settings: SEED_SETTINGS,
  source: "seed",
});

export async function getCatalog(): Promise<Catalog> {
  if (!hasSupabase()) return seedCatalog();
  const supabase = await createClient();
  const [products, categories, promos, settings] = await Promise.all([
    supabase.from("products").select(PRODUCT_SELECT).eq("active", true).order("created_at"),
    supabase.from("categories").select("*").eq("active", true).order("sort_order"),
    supabase.from("promos").select("*").eq("active", true).order("grid_position"),
    supabase.from("settings").select("key, value"),
  ]);
  const failed = [products, categories, promos, settings].find((r) => r.error);
  if (failed?.error) {
    console.error("Supabase catalog error, falling back to seed:", failed.error.message);
    return seedCatalog();
  }
  return {
    products: ((products.data ?? []) as ProductRow[]).map(toProduct),
    categories: ((categories.data ?? []) as CategoryRow[]).map(toCategory),
    promos: ((promos.data ?? []) as PromoRow[]).map(toPromo),
    settings: toSettings(settings.data ?? [], SEED_SETTINGS),
    source: "supabase",
  };
}
