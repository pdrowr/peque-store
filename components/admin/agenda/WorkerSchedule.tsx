"use client";

import { useState } from "react";
import { saveHours } from "@/app/admin/(panel)/salon/agenda/actions";
import { shiftsError } from "@/lib/agenda/slots";
import type { Shift } from "@/lib/agenda/types";
import { useSave } from "../salon/useSave";
import { fromDraft, ShiftFields, toDraft, type DraftShift } from "./ShiftFields";

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export type Member = { id: string; name: string; week: Shift[][] };

export function WorkerSchedule({ member, others }: { member: Member; others: Member[] }) {
  const saved = member.week.map(toDraft);
  const [week, setWeek] = useState<DraftShift[][]>(saved);
  const [copied, setCopied] = useState<number | null>(null);
  const { error, setError, pending, save } = useSave();
  const dirty = JSON.stringify(week) !== JSON.stringify(saved);
  const setDay = (at: number, shifts: DraftShift[]) => setWeek((all) => all.map((d, i) => (i === at ? shifts : d)));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = week.map(fromDraft);
    for (const [i, shifts] of parsed.entries()) {
      const problem = shifts ? shiftsError(shifts) : "Falta una hora.";
      if (problem) { setError(`${WEEKDAYS[i]}: ${problem}`); return; }
    }
    save(() => saveHours({ worker_id: member.id, week: parsed as Shift[][] }));
  };

  return (
    <section className="adm-panel">
      <form onSubmit={submit}>
        <div className="adm-panel-head">
          <h2>{member.name}</h2>
          {others.length > 0 && (
            <select className="adm-input" aria-label={`Copiar a ${member.name} el horario de otra persona`} value="" onChange={(e) => setWeek(others.find((o) => o.id === e.target.value)!.week.map(toDraft))}>
              <option value="" disabled>Copiar horario de…</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          )}
        </div>
        <ul className="ag-week">
          {WEEKDAYS.map((name, i) => (
            <li key={name} className={week[i].length === 0 ? "off" : ""}>
              <span className="ag-weekday">{name}{week[i].length === 0 && <small>No atiende</small>}</span>
              <ShiftFields label={`${name} de ${member.name}`} value={week[i]} onChange={(shifts) => setDay(i, shifts)} />
              {copied !== null && copied !== i
                ? <button type="button" className="btn-mini" aria-label={`Pegar en ${name}`} onClick={() => setDay(i, week[copied])}>Pegar</button>
                : week[i].length > 0 && <button type="button" className="btn-mini ghost" aria-label={copied === i ? "Terminar de pegar" : `Copiar ${name}`} onClick={() => setCopied(copied === i ? null : i)}>{copied === i ? "Listo" : "Copiar"}</button>}
            </li>
          ))}
        </ul>
        {error && <p className="fld-err">{error}</p>}
        {dirty && (
          <div className="ag-foot">
            <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => { setWeek(saved); setError(null); setCopied(null); }}>Descartar</button>
            <button type="submit" className="btn-primary ok" disabled={pending}>{pending ? "Guardando…" : `Guardar horario de ${member.name}`}</button>
          </div>
        )}
      </form>
    </section>
  );
}
