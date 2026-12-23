import { SalonTabs } from "@/components/admin/salon/SalonTabs";
import { countRequests } from "@/lib/agenda/data";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Peque Nails · Salón" };

export default async function SalonLayout({ children }: { children: React.ReactNode }) {
  const requests = await countRequests(await createClient());
  return (
    <>
      <header className="adm-head sal-head"><h1>Salón</h1><SalonTabs requests={requests} /></header>
      {children}
    </>
  );
}
