"use client";

import { usePathname } from "next/navigation";
import { SectionTabs } from "../salon/SectionTabs";

const TABS = [
  { href: "/admin/salon/agenda", label: "Citas" },
  { href: "/admin/salon/agenda/recordatorios", label: "Recordatorios" },
  { href: "/admin/salon/agenda/clientas", label: "Clientas" },
  { href: "/admin/salon/agenda/horarios", label: "Horarios" },
  { href: "/admin/salon/agenda/servicios", label: "Servicios" },
];

export function AgendaTabs() {
  const pathname = usePathname();
  const current = TABS.findLast((t) => pathname.startsWith(t.href) && (t !== TABS[0] || pathname === t.href))?.href;
  return (
    <div className="ag-bar">
      <SectionTabs label="Secciones de la agenda" tabs={TABS} current={current} />
      <a href="/citas" target="_blank" rel="noreferrer" className="adm-link-btn">Ver la página de reservas</a>
    </div>
  );
}
