"use client";

import { useState } from "react";
import { deleteException, saveException } from "@/app/admin/(panel)/salon/agenda/actions";
import { blocksLabel, startsOf } from "@/lib/agenda/slots";
import type { Exception } from "@/lib/agenda/types";
import { longDay } from "@/lib/salon/dates";
import { DeleteButton } from "../salon/DeleteButton";
import { useSave } from "../salon/useSave";
import { BlockToggles } from "./BlockToggles";

const WHOLE_SALON = "";

type Props = { blocks: number[]; team: { id: string; name: string }[]; exceptions: Exception[]; today: string };

export function ExceptionsPanel({ blocks, team, exceptions, today }: Props) {
  const [day, setDay] = useState("");
  const [who, setWho] = useState(WHOLE_SALON);
  const [starts, setStarts] = useState<number[]>([]);
  const { error, pending, save } = useSave();
  const nameOf = (id: string | null) => (id === null ? "Todo el salón" : team.find((t) => t.id === id)?.name ?? "—");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save(() => saveException({ day, worker_id: who || null, blocks: starts }), () => { setDay(""); setStarts([]); });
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
          <strong className="ag-label">{starts.length === 0 ? "No atiende ese día" : "Atiende solo en estos bloques"}</strong>
          <BlockToggles label="Día especial" blocks={blocks} value={starts} onChange={setStarts} />
        </div>
        {error && <p className="fld-err">{error}</p>}
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Guardando…" : "Agregar día especial"}</button>
      </form>
      {exceptions.length > 0 && (
        <ul className="adm-list sal-gap">
          {exceptions.map((e) => (
            <li key={e.id}>
              <span className="sal-item"><strong className="ag-cap">{longDay(e.day)}</strong><small className="adm-muted">{nameOf(e.worker_id)} · {blocksLabel(startsOf(e.shifts))}</small></span>
              <DeleteButton what={`día especial del ${longDay(e.day)}`} action={() => deleteException(e.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
