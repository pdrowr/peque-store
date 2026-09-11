import { Storefront } from "@/components/storefront/Storefront";
import { getCatalog } from "@/lib/catalog";

export const revalidate = 60;

export default async function HomePage() {
  const catalog = await getCatalog();
  return <Storefront catalog={catalog} />;
}
