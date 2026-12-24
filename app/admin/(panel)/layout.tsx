import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin";
import { countRequests } from "@/lib/agenda/data";
import { hasSupabase } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Peque Shop · Admin" };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabase()) {
    return (
      <div className="adm-login">
        <div className="adm-login-card">
          <Link href="/" className="logo"><Logo size={56} /></Link>
          <h1>Panel de administración</h1>
          <div className="adm-alert">
            Supabase no está configurado. Copia <code>.env.example</code> a <code>.env.local</code>, completa las variables y reinicia el servidor.
          </div>
          <Link href="/" className="adm-back">← Volver a la tienda</Link>
        </div>
      </div>
    );
  }
  const user = await requireAdmin();
  const requests = await countRequests(await createClient());
  return (
    <div className="adm-shell">
      <AdminNav email={user.email} requests={requests} />
      <main className="adm-main">{children}</main>
    </div>
  );
}
