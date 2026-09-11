import { notFound } from "next/navigation";
import { PromoForm } from "@/components/admin/PromoForm";
import { createClient } from "@/lib/supabase/server";
import type { PromoRow } from "@/lib/types";

export default async function EditPromoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("promos").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <header className="adm-head"><h1>{(data as PromoRow).title}</h1></header>
      <PromoForm promo={data as PromoRow} />
    </>
  );
}
