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
      <p className="adm-muted adm-intro">La tienda muestra siempre una entrada &quot;Todos&quot; con el catálogo completo; cada categoría de esta lista filtra solo sus productos. El orden de aquí es el del menú de la tienda.</p>
      <CategoryManager categories={(cats ?? []) as CategoryRow[]} usage={usage} />
    </>
  );
}
