"use client";

import { useState } from "react";
import { saveHours } from "@/app/admin/(panel)/salon/agenda/actions";
import { useSave } from "../salon/useSave";
import { BlockToggles } from "./BlockToggles";

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export type Member = { id: string; name: string; week: number[][] };

export function WorkerSchedule({ blocks, member, others }: { blocks: number[]; member: Member; others: Member[] }) {
  const saved = member.week;
  const [week, setWeek] = useState(saved);
  const [copied, setCopied] = useState<number | null>(null);
  const { error, setError, pending, save } = useSave();
  const dirty = JSON.stringify(week) !== JSON.stringify(saved);
  const setDay = (at: number, starts: number[]) => setWeek((all) => all.map((d, i) => (i === at ? starts : d)));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save(() => saveHours({ worker_id: member.id, week }));
  };

  return (
    <section className="adm-panel">
      <form onSubmit={submit}>
        <div className="adm-panel-head">
          <h2>{member.name}</h2>
          {others.length > 0 && (
            <select className="adm-input" aria-label={`Copiar a ${member.name} el horario de otra persona`} value="" onChange={(e) => setWeek(others.find((o) => o.id === e.target.value)!.week)}>
              <option value="" disabled>Copiar horario de…</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          )}
        </div>
        <ul className="ag-week">
          {WEEKDAYS.map((name, i) => (
            <li key={name} className={week[i].length === 0 ? "off" : ""}>
              <span className="ag-weekday">{name}{week[i].length === 0 && <small>No atiende</small>}</span>
              <BlockToggles label={`${name} de ${member.name}`} blocks={blocks} value={week[i]} onChange={(starts) => setDay(i, starts)} />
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
