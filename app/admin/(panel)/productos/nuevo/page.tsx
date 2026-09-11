import { ProductForm } from "@/components/admin/ProductForm";
import { createClient } from "@/lib/supabase/server";

export default async function NewProductPage() {
  const supabase = await createClient();
  const { data: cats } = await supabase.from("categories").select("id, label").order("sort_order");
  return (
    <>
      <header className="adm-head"><h1>Nuevo producto</h1></header>
      <ProductForm categories={cats ?? []} />
    </>
  );
}
