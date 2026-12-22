"use client";

import { useState } from "react";
import { saveRate } from "@/app/admin/(panel)/salon/actions";
import type { DayRate } from "@/lib/salon/data";
import { amountToInput, formatRate, parseRate } from "@/lib/salon/money";
import type { RateKind } from "@/lib/salon/types";
import { useSave } from "./useSave";

const KINDS: { kind: RateKind; label: string }[] = [
  { kind: "USD", label: "Dólar BCV" },
  { kind: "EUR", label: "Euro BCV" },
];

export function RateCard({ day, current, locked }: { day: string; current: DayRate | null; locked: boolean }) {
  const bcv: Record<RateKind, number | null> = { USD: current?.bcv_usd ?? null, EUR: current?.bcv_eur ?? null };
  const [kind, setKind] = useState<RateKind>(current?.rate_kind ?? "USD");
  const [raw, setRaw] = useState(current ? amountToInput(current.rate) : "");
  const { error, setError, pending, save } = useSave();

  const rate = parseRate(raw);
  const dirty = !current || kind !== current.rate_kind || rate !== current.rate;
  const custom = rate != null && rate !== bcv[kind];

  const pick = (next: RateKind) => {
    setKind(next);
    const official = bcv[next];
    if (official) setRaw(amountToInput(official));
  };

  const submit = () => {
    if (!rate) { setError("Escribe una tasa válida, por ejemplo 948,46"); return; }
    save(() => saveRate({ day, kind, rate, custom }));
  };

  return (
    <section className="adm-panel sal-rate">
      <div className="sal-rate-kinds" role="radiogroup" aria-label="Tasa de referencia">
        {KINDS.map((k) => (
          <button key={k.kind} type="button" role="radio" aria-checked={!custom && kind === k.kind} disabled={locked || pending} className={!custom && kind === k.kind ? "on" : ""} onClick={() => pick(k.kind)}>
            <span>{k.label}</span>
            <strong>{bcv[k.kind] ? formatRate(bcv[k.kind]!) : "—"}</strong>
          </button>
        ))}
      </div>
      <div className="fld">
        <label htmlFor="sal-rate">Tasa a usar{custom && " (personalizada)"}</label>
        <div className="sal-rate-edit">
          <input id="sal-rate" type="text" inputMode="decimal" autoComplete="off" value={raw} disabled={locked} onChange={(e) => setRaw(e.target.value)} />
          {!locked && dirty && <button type="button" className="btn-primary" disabled={pending} onClick={submit}>{pending ? "Guardando…" : "Usar esta tasa"}</button>}
        </div>
      </div>
      {error && <p className="fld-err">{error}</p>}
      {current?.source === "previous" && <p className="adm-muted">No se pudo consultar el BCV. Se propone la última tasa guardada: revísala.</p>}
      {!current && <p className="fld-err">No se pudo consultar el BCV. Escribe la tasa para registrar cobros.</p>}
      {!locked && dirty && <p className="adm-muted">Se aplicará a todos los días que no estén cerrados en nómina y recalculará sus montos en Bs.</p>}
      {!dirty && current.is_custom && !locked && <p className="adm-muted">Vigente en todas las vistas hasta que elijas otra o vuelvas a Dólar o Euro BCV.</p>}
    </section>
  );
}
