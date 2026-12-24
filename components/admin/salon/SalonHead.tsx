"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/salon", label: "Diario" },
  { href: "/admin/salon/pendientes", label: "Pendientes" },
  { href: "/admin/salon/caja", label: "Gastos y caja" },
  { href: "/admin/salon/nomina", label: "Nómina" },
  { href: "/admin/salon/equipo", label: "Equipo" },
];

export function SalonHead() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin/salon/agenda")) return null;
  return (
    <header className="adm-head sal-head">
      <h1>Salón</h1>
      <nav className="sal-tabs" aria-label="Secciones del salón">
        {TABS.map((t) => <Link key={t.href} href={t.href} className={pathname === t.href ? "on" : ""} aria-current={pathname === t.href ? "page" : undefined}>{t.label}</Link>)}
      </nav>
    </header>
  );
}
