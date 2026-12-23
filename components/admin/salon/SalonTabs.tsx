"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const AGENDA = "/admin/salon/agenda";

const TABS = [
  { href: "/admin/salon", label: "Diario" },
  { href: AGENDA, label: "Agenda" },
  { href: "/admin/salon/pendientes", label: "Pendientes" },
  { href: "/admin/salon/caja", label: "Gastos y caja" },
  { href: "/admin/salon/nomina", label: "Nómina" },
  { href: "/admin/salon/equipo", label: "Equipo" },
];

export function SalonTabs({ requests }: { requests: number }) {
  const pathname = usePathname();
  const isOn = (href: string) => (href === AGENDA ? pathname.startsWith(AGENDA) : pathname === href);
  return (
    <nav className="sal-tabs" aria-label="Secciones del salón">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={isOn(t.href) ? "on" : ""} aria-current={isOn(t.href) ? "page" : undefined}>
          {t.label}{t.href === AGENDA && requests > 0 && <span className="sal-badge" aria-label={`${requests} por aprobar`}>{requests}</span>}
        </Link>
      ))}
    </nav>
  );
}
