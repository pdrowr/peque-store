"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { SignOutForm } from "@/components/admin/SignOutForm";

const AGENDA = "/admin/salon/agenda";

const SECTIONS = [
  {
    title: "Peque Shop",
    items: [
      { href: "/admin", label: "Resumen", icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
      { href: "/admin/productos", label: "Productos", icon: "M8 4 4 7l2 3 2-1v8h8v-8l2 1 2-3-4-3-2 2H10z" },
      { href: "/admin/categorias", label: "Categorías", icon: "M4 6h16M4 12h16M4 18h10" },
      { href: "/admin/promos", label: "Promos", icon: "M13 2 4 14h7l-2 8 11-13h-7z" },
      { href: "/admin/pedidos", label: "Pedidos", icon: "M6 8h12l1 12H5zM9 8c0-2 1-3 3-3s3 1 3 3" },
      { href: "/admin/ajustes", label: "Ajustes", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-5l-.4 3.1a7 7 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 3.1h5l.4-3.1a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z" },
    ],
  },
  {
    title: "Peque Nails",
    items: [
      { href: "/admin/salon", label: "Salón", icon: "M9 3h6v6H9zM8 9h8l1 4v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-6z" },
      { href: AGENDA, label: "Agenda", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
    ],
  },
];

export function AdminNav({ email, requests }: { email: string; requests: number }) {
  const pathname = usePathname();
  const isOn = (href: string) => {
    if (href === "/admin") return pathname === href;
    if (href === "/admin/salon" && pathname.startsWith(AGENDA)) return false;
    return pathname.startsWith(href);
  };
  return (
    <aside className="adm-side">
      <Link href="/" className="logo"><Logo size={46} /></Link>
      <span className="adm-tag">Admin</span>
      <nav className="adm-nav" aria-label="Administración">
        {SECTIONS.map((section) => (
          <section key={section.title} aria-label={section.title}>
            <h2>{section.title}</h2>
            <div className="explore-nav">
              {section.items.map((it) => (
                <Link key={it.href} href={it.href} className={`exp-item ${isOn(it.href) ? "on" : ""}`} aria-current={isOn(it.href) ? "page" : undefined}>
                  <span className="exp-ico"><svg viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"><path d={it.icon} /></svg></span>
                  {it.label}
                  {it.href === AGENDA && requests > 0 && <span className="sal-badge" aria-label={`${requests} por aprobar`}>{requests}</span>}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </nav>
      <div className="adm-user">
        <span className="user-av">{email.charAt(0).toUpperCase()}</span>
        <span className="adm-user-mail" title={email}>{email}</span>
        <SignOutForm className="adm-link-btn">Salir</SignOutForm>
      </div>
      <Link href="/" className="adm-back">← Ver tienda</Link>
    </aside>
  );
}
