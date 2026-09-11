import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Storefront } from "@/components/storefront/Storefront";
import { getCatalog } from "@/lib/catalog";
import { CLP } from "@/lib/format";

export const revalidate = 60;

type Props = { params: Promise<{ sku: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sku } = await params;
  const catalog = await getCatalog();
  const p = catalog.products.find((x) => x.sku === decodeURIComponent(sku));
  if (!p) return { title: "Producto no encontrado · Peque Shop" };
  return {
    title: `${p.name} · Peque Shop`,
    description: `${p.brand} · ${CLP(p.price)}. ${p.desc}`,
    openGraph: p.images[0] ? { images: [p.images[0]] } : undefined,
  };
}

export default async function ProductPage({ params }: Props) {
  const { sku } = await params;
  const catalog = await getCatalog();
  const product = catalog.products.find((x) => x.sku === decodeURIComponent(sku));
  if (!product) notFound();
  return <Storefront catalog={catalog} initialProduct={product} />;
}
