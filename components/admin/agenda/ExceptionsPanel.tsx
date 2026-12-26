"use client";

import { useState } from "react";
import { deleteExceptions, saveException } from "@/app/admin/(panel)/salon/agenda/actions";
import { blocksLabel } from "@/lib/agenda/slots";
import { groupSpecialDays, type SpecialPeriod } from "@/lib/agenda/specialDays";
import type { Exception } from "@/lib/agenda/types";
import { longDay } from "@/lib/salon/dates";
import { DeleteButton } from "../salon/DeleteButton";
import { useSave } from "../salon/useSave";
import { BlockToggles } from "./BlockToggles";

const WHOLE_SALON = "";

type Props = { blocks: number[]; team: { id: string; name: string }[]; exceptions: Exception[]; today: string };

const periodLabel = ({ from, to }: SpecialPeriod) => (from === to ? longDay(from) : `${longDay(from)} al ${longDay(to)}`);

export function ExceptionsPanel({ blocks, team, exceptions, today }: Props) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [who, setWho] = useState(WHOLE_SALON);
  const [closed, setClosed] = useState(true);
  const [starts, setStarts] = useState<number[]>([]);
  const { error, setError, pending, save } = useSave();
  const nameOf = (id: string | null) => (id === null ? "Todo el salón" : team.find((t) => t.id === id)?.name ?? "—");
  const isRange = to !== "" && to !== from;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!closed && starts.length === 0) { setError("Marca al menos una hora en que sí se atiende, o elige «Cerrado»."); return; }
    save(() => saveException({ from, to: to || from, worker_id: who || null, blocks: closed ? [] : starts }), () => { setFrom(""); setTo(""); setClosed(true); setStarts([]); });
  };

  return (
    <section className="adm-panel">
      <h2>Días especiales</h2>
      <p className="adm-muted">Feriados, permisos, vacaciones o un horario distinto. Las citas ya tomadas en esas fechas no se cancelan solas.</p>
      <form className="sal-form sal-gap" onSubmit={submit}>
        <div className="ag-dates">
          <label className="ag-field"><span className="ag-label">Desde</span><input className="adm-input" type="date" required min={today} value={from} onChange={(e) => { setFrom(e.target.value); if (to && to < e.target.value) setTo(""); }} /></label>
          <label className="ag-field"><span className="ag-label">Hasta (opcional)</span><input className="adm-input" type="date" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <label className="ag-field wide"><span className="ag-label">Quién</span>
            <select className="adm-input" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value={WHOLE_SALON}>Todo el salón</option>
              {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="ag-who">
          <legend className="ag-label">{isRange ? "Esos días" : "Ese día"}</legend>
          <label className="adm-check"><input type="radio" name="special" checked={closed} onChange={() => setClosed(true)} /> Cerrado, no se atiende</label>
          <label className="adm-check"><input type="radio" name="special" checked={!closed} onChange={() => setClosed(false)} /> Se atiende solo a ciertas horas</label>
        </fieldset>
        {!closed && (
          <div>
            <strong className="ag-label">Marca las horas en que sí se atiende</strong>
            <BlockToggles label="Horas en que sí se atiende" blocks={blocks} value={starts} onChange={setStarts} />
            {isRange && <p className="adm-muted">Los días de la semana en que normalmente no se atiende siguen cerrados.</p>}
          </div>
        )}
        {error && <p className="fld-err" role="alert">{error}</p>}
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Guardando…" : closed ? (isRange ? "Cerrar esos días" : "Cerrar ese día") : "Guardar horario especial"}</button>
      </form>
      {exceptions.length > 0 && (
        <ul className="adm-list sal-gap">
          {groupSpecialDays(exceptions).map((p) => (
            <li key={p.ids[0]}>
              <span className="sal-item"><strong className="ag-cap">{periodLabel(p)}</strong><small className="adm-muted">{nameOf(p.worker_id)} · {p.starts.length === 0 ? <b className="sal-diff">Cerrado</b> : `Se atiende: ${blocksLabel(p.starts)}`}</small></span>
              <DeleteButton what={`día especial del ${periodLabel(p)}`} action={() => deleteExceptions(p.ids)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
