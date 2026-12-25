"use client";

import { useState } from "react";
import { saveBlocks } from "@/app/admin/(panel)/salon/agenda/actions";
import { formatClock, formatDuration, toMinutes } from "@/lib/agenda/time";
import type { AgendaConfig } from "@/lib/agenda/types";
import { useSave } from "../salon/useSave";

const DURATIONS = [30, 45, 60, 75, 90, 105, 120, 150, 180];

export function BlocksPanel({ config: { blocks, visit_minutes } }: { config: AgendaConfig }) {
  const [clock, setClock] = useState("");
  const { error, setError, pending, save } = useSave();
  const update = (patch: Partial<Pick<AgendaConfig, "blocks" | "visit_minutes">>, onDone?: () => void) => save(() => saveBlocks({ blocks, visit_minutes, ...patch }), onDone);

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    const block = toMinutes(clock);
    if (block == null) { setError("Escribe la hora del bloque."); return; }
    if (blocks.includes(block)) { setError("Ese bloque ya existe."); return; }
    update({ blocks: [...blocks, block] }, () => setClock(""));
  };

  return (
    <section className="adm-panel sal-form">
      <h2>Bloques del salón</h2>
      <p className="adm-muted">Las horas en que puede empezar una cita. Al agregar una, márcala en el horario de quien la atienda. Al quitarla, nadie la ofrece; las citas ya tomadas se mantienen.</p>
      <div className="ag-blocks">
        {blocks.map((block) => (
          <span key={block} className="ag-block on">{formatClock(block)}<button type="button" className="ag-remove" aria-label={`Quitar el bloque de ${formatClock(block)}`} disabled={pending} onClick={() => update({ blocks: blocks.filter((b) => b !== block) })}>×</button></span>
        ))}
      </div>
      <form className="ag-add" onSubmit={add}>
        <input className="adm-input" type="time" required aria-label="Hora del bloque nuevo" value={clock} onChange={(e) => setClock(e.target.value)} />
        <button type="submit" className="btn-mini" disabled={pending}>Agregar bloque</button>
      </form>
      <label className="ag-field"><span className="ag-label">Cada cita dura</span>
        <select className="adm-input" value={visit_minutes} disabled={pending} onChange={(e) => update({ visit_minutes: Number(e.target.value) })}>
          {[...new Set([...DURATIONS, visit_minutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{formatDuration(m)}</option>)}
        </select>
      </label>
      {error && <p className="fld-err">{error}</p>}
    </section>
  );
}
