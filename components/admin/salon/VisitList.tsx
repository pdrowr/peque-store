"use client";

import { useState } from "react";
import { deleteVisit } from "@/app/admin/(panel)/salon/actions";
import { formatMoney } from "@/lib/salon/money";
import { METHODS, type Visit } from "@/lib/salon/types";
import { DeleteButton } from "./DeleteButton";
import { VisitForm, type LineOption } from "./VisitForm";

type Props = { day: string; rate: number | null; lines: LineOption[]; visits: Visit[]; locked: boolean };

export function VisitList({ day, rate, lines, visits, locked }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const nameOf = (id: string) => lines.find((l) => l.id === id)?.name ?? "—";
  if (visits.length === 0) return <p className="adm-muted">Aún no hay clientas registradas este día.</p>;
  return (
    <ol className="sal-visits">
      {visits.map((visit) => (
        <li key={visit.id}>
          {editing === visit.id ? (
            <VisitForm day={day} rate={rate} lines={lines} visit={visit} onDone={() => setEditing(null)} />
          ) : (
            <>
              <div className="sal-visit-head">
                <span className="adm-strong">{visit.description}</span>
                {!locked && (
                  <span className="adm-row-actions">
                    <button type="button" className="btn-mini ghost" aria-label={`Editar ${visit.description}`} onClick={() => setEditing(visit.id)}>Editar</button>
                    <DeleteButton what={visit.description} action={() => deleteVisit(visit.id)} />
                  </span>
                )}
              </div>
              {visit.salon_charges.length === 0 ? <span className="adm-status pendiente">Sin cobrar</span> : (
                <ul className="sal-charges">
                  {visit.salon_charges.map((c) => (
                    <li key={c.id}><span>{nameOf(c.line_id)}</span><strong>{formatMoney(c.amount, METHODS[c.method].currency)}</strong><small>{METHODS[c.method].label}</small></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
