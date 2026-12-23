"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/salon/agenda", label: "Citas" },
  { href: "/admin/salon/agenda/horarios", label: "Horarios" },
  { href: "/admin/salon/agenda/servicios", label: "Servicios" },
];

export function AgendaTabs() {
  const pathname = usePathname();
  return (
    <div className="ag-bar">
      <nav className="sal-tabs" aria-label="Secciones de la agenda">
        {TABS.map((t) => <Link key={t.href} href={t.href} className={pathname === t.href ? "on" : ""} aria-current={pathname === t.href ? "page" : undefined}>{t.label}</Link>)}
      </nav>
      <a href="/citas" target="_blank" rel="noreferrer" className="adm-link-btn">Ver la página de reservas</a>
    </div>
  );
}
