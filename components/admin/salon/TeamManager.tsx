"use client";

import { useState } from "react";
import { saveLine, saveWorker } from "@/app/admin/(panel)/salon/actions";
import { amountToInput, parseRate } from "@/lib/salon/money";
import type { Line, Worker } from "@/lib/salon/types";
import { useSave } from "./useSave";

function LineRow({ worker, line, onDone }: { worker: Worker; line?: Line; onDone?: () => void }) {
  const [label, setLabel] = useState(line?.label ?? "");
  const [pct, setPct] = useState(amountToInput(line?.commission_pct ?? 40));
  const { error, setError, pending, save } = useSave();
  const parsed = parseRate(pct);
  const dirty = !line || label !== line.label || (!worker.is_owner && parsed !== line.commission_pct);

  const persist = (active: boolean) => {
    if (parsed == null) { setError("Escribe un porcentaje válido"); return; }
    save(() => saveLine({ id: line?.id ?? null, worker_id: worker.id, label, commission_pct: parsed, active }), onDone);
  };

  return (
    <form className={`sal-line ${line && !line.active ? "adm-row-off" : ""}`} onSubmit={(e) => { e.preventDefault(); persist(line?.active ?? true); }}>
      <input className="adm-input" required maxLength={40} aria-label={`Servicio de ${worker.name}`} placeholder="Manos, pies…" value={label} onChange={(e) => setLabel(e.target.value)} />
      {!worker.is_owner && (
        <span className="sal-pct"><input className="adm-input" inputMode="decimal" aria-label={`Porcentaje de ${worker.name}`} value={pct} onChange={(e) => setPct(e.target.value)} />%</span>
      )}
      {dirty && <button className="btn-mini" type="submit" disabled={pending}>{line ? "Guardar" : "Agregar"}</button>}
      {line && !dirty && <button className="btn-mini ghost" type="button" disabled={pending} onClick={() => persist(!line.active)}>{line.active ? "Desactivar" : "Activar"}</button>}
      {!line && <button className="btn-mini ghost" type="button" onClick={onDone}>Cancelar</button>}
      {error && <span className="fld-err">{error}</span>}
    </form>
  );
}

function WorkerCard({ worker, lines }: { worker: Worker; lines: Line[] }) {
  const [name, setName] = useState(worker.name);
  const [adding, setAdding] = useState(lines.length === 0);
  const { error, pending, save } = useSave();
  const update = (patch: Partial<Worker>) => save(() => saveWorker({ id: worker.id, name, is_owner: worker.is_owner, active: worker.active, ...patch }));
  return (
    <section className={`adm-panel ${worker.active ? "" : "adm-row-off"}`}>
      <form className="sal-line" onSubmit={(e) => { e.preventDefault(); update({}); }}>
        <input className="adm-input sal-name" required maxLength={60} aria-label="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
        {name !== worker.name && <button className="btn-mini" type="submit" disabled={pending}>Guardar</button>}
        <label className="adm-check"><input type="checkbox" checked={worker.is_owner} disabled={pending} onChange={(e) => update({ is_owner: e.target.checked })} /> Dueña (sin comisión)</label>
        <button className="btn-mini ghost" type="button" disabled={pending} onClick={() => update({ active: !worker.active })}>{worker.active ? "Desactivar" : "Activar"}</button>
      </form>
      {error && <p className="fld-err">{error}</p>}
      <div className="sal-lines">
        {lines.map((line) => <LineRow key={line.id} worker={worker} line={line} />)}
        {adding ? <LineRow worker={worker} onDone={() => setAdding(false)} /> : <button type="button" className="adm-link-btn" onClick={() => setAdding(true)}>+ Agregar servicio</button>}
      </div>
    </section>
  );
}

export function TeamManager({ workers, lines }: { workers: Worker[]; lines: Line[] }) {
  const [name, setName] = useState("");
  const { error, pending, save } = useSave();
  return (
    <div className="adm-stack sal-team">
      {workers.map((w) => <WorkerCard key={w.id} worker={w} lines={lines.filter((l) => l.worker_id === w.id)} />)}
      <section className="adm-panel">
        <h2>Agregar persona</h2>
        <form className="sal-line" onSubmit={(e) => { e.preventDefault(); save(() => saveWorker({ id: null, name, is_owner: false, active: true }), () => setName("")); }}>
          <input className="adm-input sal-name" required maxLength={60} aria-label="Nombre de la persona" placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn-mini" type="submit" disabled={pending}>{pending ? "Agregando…" : "Agregar"}</button>
        </form>
        {error && <p className="fld-err">{error}</p>}
      </section>
    </div>
  );
}
