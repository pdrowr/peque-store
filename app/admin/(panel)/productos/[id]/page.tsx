import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { createClient } from "@/lib/supabase/server";
import type { ProductRow } from "@/lib/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function EditProductPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { created } = await searchParams;
  const supabase = await createClient();
  const [{ data: cats }, { data: product }, { data: images }] = await Promise.all([
    supabase.from("categories").select("id, label").order("sort_order"),
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_images").select("id, storage_path, sort_order").eq("product_id", id).order("sort_order"),
  ]);
  if (!product) notFound();
  return (
    <>
      <header className="adm-head"><h1>{(product as ProductRow).name}</h1></header>
      {created && <div className="adm-success">Producto creado. Ahora puedes subir imágenes.</div>}
      <ProductForm categories={cats ?? []} product={product as ProductRow} images={images ?? []} />
    </>
  );
}
