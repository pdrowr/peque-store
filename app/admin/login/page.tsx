import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { LoginForm } from "@/components/admin/LoginForm";
import { getAdminUser } from "@/lib/admin";
import { hasSupabase } from "@/lib/supabase/env";

export const metadata = { title: "Acceso · Peque Shop Admin" };

type Props = { searchParams: Promise<{ error?: string; next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { error, next } = await searchParams;
  const configured = hasSupabase();
  const user = configured ? await getAdminUser() : null;
  if (user && user.role === "admin") redirect(next && next.startsWith("/admin") ? next : "/admin");

  return (
    <div className="adm-login">
      <div className="adm-login-card">
        <Link href="/" className="logo"><Logo size={56} /></Link>
        <h1>Panel de administración</h1>
        {!configured ? (
          <div className="adm-alert">
            Supabase no está configurado. Copia <code>.env.example</code> a <code>.env.local</code> y completa las variables para habilitar el acceso.
          </div>
        ) : user ? (
          <>
            <div className="adm-alert">
              Tu cuenta <b>{user.email}</b> no tiene permisos de administrador. Pide a un administrador que te habilite.
            </div>
            <form action="/admin/auth/signout" method="post"><button className="btn-ghost" type="submit">Cerrar sesión</button></form>
          </>
        ) : (
          <>
            {error === "forbidden" && <div className="adm-alert">Tu cuenta no tiene permisos de administrador.</div>}
            {error === "link" && <div className="adm-alert">El enlace expiró o ya fue usado. Pide uno nuevo.</div>}
            <p className="adm-muted">Te enviaremos un enlace de acceso a tu correo. Sin contraseñas.</p>
            <LoginForm next={next ?? "/admin"} />
          </>
        )}
        <Link href="/" className="adm-back">← Volver a la tienda</Link>
      </div>
    </div>
  );
}
