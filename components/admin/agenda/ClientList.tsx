"use client";

import Link from "next/link";
import { useState } from "react";
import { filterClients, type Client, type ClientFilter } from "@/lib/agenda/clients";
import { comeBackMessage, whatsappLink } from "@/lib/agenda/messages";
import { dayMonth } from "@/lib/salon/dates";
import { formatUsd } from "@/lib/salon/money";

const FILTERS: { key: ClientFilter; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "away", label: "Más de un mes sin venir" },
  { key: "missed", label: "Han faltado" },
];

const EMPTY: Record<ClientFilter, string> = {
  all: "Todavía no hay clientas. Aparecen aquí al agendar una cita o al elegirlas en el Diario.",
  away: "Nadie lleva más de un mes sin venir.",
  missed: "Ninguna clienta ha faltado.",
};

const facts = (c: Client) =>
  [
    c.visits === 0 ? "Sin visitas todavía" : `${c.visits} ${c.visits === 1 ? "visita" : "visitas"}, última ${dayMonth(c.last_visit!)}`,
    c.spent_usd > 0 && formatUsd(c.spent_usd),
    c.next_visit && `próxima cita ${dayMonth(c.next_visit)}`,
  ].filter(Boolean).join(" · ");

export function ClientList({ clients, today }: { clients: Client[]; today: string }) {
  const [filter, setFilter] = useState<ClientFilter>("all");
  const [search, setSearch] = useState("");
  const shown = filterClients(clients, filter, search, today);
  return (
    <section className="adm-panel">
      <div className="cl-tools">
        <input className="adm-input" type="search" aria-label="Buscar clienta" placeholder="Buscar por nombre o teléfono" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="cl-filters" role="group" aria-label="Mostrar">
          {FILTERS.map((f) => <button key={f.key} type="button" className={`ag-block ${filter === f.key ? "on" : ""}`} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label} ({filterClients(clients, f.key, "", today).length})</button>)}
        </div>
      </div>
      {shown.length === 0 ? <p className="adm-muted">{search.trim() ? "No hay clientas con ese nombre o teléfono." : EMPTY[filter]}</p> : (
        <ul className="adm-list cl-list">
          {shown.map((c) => (
            <li key={c.client_key}>
              <span className="sal-item">
                <Link className="adm-strong" href={`/admin/salon/agenda/clientas/${c.latest_group_id}`}>{c.client_name}</Link>
                <small className="adm-muted">{facts(c)}</small>
                {c.no_shows > 0 && <small className="sal-diff">Ha faltado {c.no_shows === 1 ? "1 vez" : `${c.no_shows} veces`}</small>}
              </span>
              {filter === "away" && (c.client_phone
                ? <a className="btn-mini wa" href={whatsappLink(c.client_phone, comeBackMessage(c.client_name))} target="_blank" rel="noreferrer">Escribirle</a>
                : <span className="adm-muted">Sin WhatsApp</span>)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
