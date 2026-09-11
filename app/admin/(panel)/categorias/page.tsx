import { CategoryManager } from "@/components/admin/CategoryManager";
import { createClient } from "@/lib/supabase/server";
import type { CategoryRow } from "@/lib/types";

export default async function CategoriesPage() {
  const supabase = await createClient();
  const [{ data: cats }, { data: counts }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("products").select("category_id"),
  ]);
  const usage: Record<string, number> = {};
  (counts ?? []).forEach((r) => { usage[r.category_id] = (usage[r.category_id] ?? 0) + 1; });
  return (
    <>
      <header className="adm-head"><h1>Categorías</h1></header>
      <p className="adm-muted adm-intro">La primera categoría de la lista actúa como &quot;New In&quot; y muestra todos los productos del género elegido. La categoría con id <code>inspiration</code> muestra todo el catálogo.</p>
      <CategoryManager categories={(cats ?? []) as CategoryRow[]} usage={usage} />
    </>
  );
}
