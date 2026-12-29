"use client";

import { useState } from "react";
import { deleteVisit } from "@/app/admin/(panel)/salon/actions";
import type { KnownClient } from "@/lib/agenda/clients";
import { expectedMethod, isOwed, visitUsd } from "@/lib/salon/calc";
import { dayMonth } from "@/lib/salon/dates";
import { formatMoney } from "@/lib/salon/money";
import { METHODS, type Visit } from "@/lib/salon/types";
import { clientOf, isFromAgenda } from "@/lib/salon/visitClient";
import { DeleteButton } from "./DeleteButton";
import { LinkClient } from "./LinkClient";
import { SettleVisit, UndoSettlement } from "./SettleVisit";
import { VisitForm, type LineOption } from "./VisitForm";

type Props = { day: string; rate: number | null; lines: LineOption[]; clients: KnownClient[]; visits: Visit[]; locked: boolean };

export function VisitList({ day, rate, lines, clients, visits, locked }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const nameOf = (id: string) => lines.find((l) => l.id === id)?.name ?? "—";
  if (visits.length === 0) return <p className="adm-muted">Aún no hay clientas registradas este día.</p>;
  return (
    <ol className="sal-visits">
      {visits.map((visit) => (
        <li key={visit.id}>
          {editing === visit.id ? (
            <VisitForm day={day} rate={rate} lines={lines} clients={clients} visit={visit} onDone={() => setEditing(null)} />
          ) : (
            <>
              <div className="sal-visit-head">
                <span className="adm-strong">{visit.description}</span>
                {isOwed(visit) && <span className="adm-status pendiente sal-paid">Pendiente de pago</span>}
                {visit.settled_on && <span className="adm-status activo sal-paid">Pagó el {dayMonth(visit.settled_on)}{visit.settled_method && ` · ${METHODS[visit.settled_method].label}`}</span>}
                {!locked && !visit.settled_on && (
                  <span className="adm-row-actions">
                    <button type="button" className="btn-mini ghost" aria-label={`Editar ${visit.description}`} onClick={() => setEditing(visit.id)}>Editar</button>
                    <DeleteButton what={visit.description} action={() => deleteVisit(visit.id)} />
                  </span>
                )}
              </div>
              {visit.salon_charges.length === 0 ? <span className="adm-status pendiente">Sin montos</span> : (
                <ul className="sal-charges">
                  {visit.salon_charges.map((c) => (
                    <li key={c.id}><span>{nameOf(c.line_id)}</span><strong>{formatMoney(c.amount, METHODS[c.method].currency)}</strong><small>{!visit.is_credit && METHODS[c.method].label}</small></li>
                  ))}
                </ul>
              )}
              <LinkClient visitId={visit.id} client={clientOf(visit)} fixed={isFromAgenda(visit)} clients={clients} />
              {isOwed(visit) && <div className="sal-visit-pay"><SettleVisit id={visit.id} name={visit.description} serviceDay={visit.day} debtUsd={rate ? visitUsd(visit, { [day]: rate }) : 0} rate={rate} initialMethod={expectedMethod(visit)} /></div>}
              {visit.settled_on && <div className="sal-visit-pay"><UndoSettlement id={visit.id} name={visit.description} /></div>}
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
