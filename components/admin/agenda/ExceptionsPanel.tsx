"use client";

import { useState } from "react";
import { deleteException, saveException } from "@/app/admin/(panel)/salon/agenda/actions";
import { shiftsError, shiftsLabel } from "@/lib/agenda/slots";
import type { Exception } from "@/lib/agenda/types";
import { longDay } from "@/lib/salon/dates";
import { DeleteButton } from "../salon/DeleteButton";
import { useSave } from "../salon/useSave";
import { fromDraft, ShiftFields, type DraftShift } from "./ShiftFields";

const WHOLE_SALON = "";

type Props = { team: { id: string; name: string }[]; exceptions: Exception[]; today: string };

export function ExceptionsPanel({ team, exceptions, today }: Props) {
  const [day, setDay] = useState("");
  const [who, setWho] = useState(WHOLE_SALON);
  const [shifts, setShifts] = useState<DraftShift[]>([]);
  const { error, setError, pending, save } = useSave();
  const nameOf = (id: string | null) => (id === null ? "Todo el salón" : team.find((t) => t.id === id)?.name ?? "—");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = fromDraft(shifts);
    const problem = parsed ? shiftsError(parsed) : "Falta una hora.";
    if (!parsed || problem) { setError(problem); return; }
    save(() => saveException({ day, worker_id: who || null, shifts: parsed }), () => { setDay(""); setShifts([]); });
  };

  return (
    <section className="adm-panel">
      <h2>Días especiales</h2>
      <p className="adm-muted">Un feriado, un permiso o un horario distinto en una sola fecha. Las citas ya tomadas ese día no se cancelan solas.</p>
      <form className="sal-form sal-gap" onSubmit={submit}>
        <div className="sal-inline">
          <input className="adm-input" type="date" required min={today} aria-label="Fecha" value={day} onChange={(e) => setDay(e.target.value)} />
          <select className="adm-input" aria-label="Quién" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value={WHOLE_SALON}>Todo el salón</option>
            {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <strong className="ag-label">{shifts.length === 0 ? "No atiende ese día" : "Atiende solo en este horario"}</strong>
          <ShiftFields label="Día especial" value={shifts} onChange={setShifts} />
        </div>
        {error && <p className="fld-err">{error}</p>}
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Guardando…" : "Agregar día especial"}</button>
      </form>
      {exceptions.length > 0 && (
        <ul className="adm-list sal-gap">
          {exceptions.map((e) => (
            <li key={e.id}>
              <span className="sal-item"><strong className="ag-cap">{longDay(e.day)}</strong><small className="adm-muted">{nameOf(e.worker_id)} · {shiftsLabel(e.shifts)}</small></span>
              <DeleteButton what={`día especial del ${longDay(e.day)}`} action={() => deleteException(e.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
