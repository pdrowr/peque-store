"use client";

import { usePathname } from "next/navigation";
import { SectionTabs } from "./SectionTabs";

const TABS = [
  { href: "/admin/salon", label: "Diario" },
  { href: "/admin/salon/pendientes", label: "Pendientes" },
  { href: "/admin/salon/caja", label: "Gastos y caja" },
  { href: "/admin/salon/nomina", label: "Nómina" },
  { href: "/admin/salon/reporte", label: "Reporte" },
  { href: "/admin/salon/equipo", label: "Equipo" },
];

export function SalonHead() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin/salon/agenda")) return null;
  return (
    <header className="adm-head sal-head">
      <h1>Salón</h1>
      <SectionTabs label="Secciones del salón" tabs={TABS} current={pathname} />
    </header>
  );
}
