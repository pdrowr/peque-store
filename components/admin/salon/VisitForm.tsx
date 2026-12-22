"use client";

import { useState } from "react";
import { saveVisit } from "@/app/admin/(panel)/salon/actions";
import { amountToInput, cents, formatUsd, parseAmount, toUsd } from "@/lib/salon/money";
import { DEFAULT_METHOD, METHODS, type Method, type Visit } from "@/lib/salon/types";
import { AmountInput, MethodSelect, methodSymbol } from "./MoneyFields";
import { useSave } from "./useSave";

export type LineOption = { id: string; name: string; active: boolean };
type Entry = { key: number; lineId: string; method: Method; raw: string };

type Props = { day: string; rate: number | null; lines: LineOption[]; visit?: Visit; onDone?: () => void };

function initialEntries(lines: LineOption[], visit?: Visit): Entry[] {
  return lines
    .flatMap((line) => {
      const charges = visit?.salon_charges.filter((c) => c.line_id === line.id) ?? [];
      if (charges.length > 0) return charges.map((c) => ({ lineId: line.id, method: c.method, raw: amountToInput(c.amount) }));
      return line.active ? [{ lineId: line.id, method: DEFAULT_METHOD, raw: "" }] : [];
    })
    .map((entry, key) => ({ ...entry, key }));
}

export function VisitForm({ day, rate, lines, visit, onDone }: Props) {
  const [description, setDescription] = useState(visit?.description ?? "");
  const [entries, setEntries] = useState(() => initialEntries(lines, visit));
  const [isCredit, setIsCredit] = useState(visit?.is_credit ?? false);
  const { error, setError, pending, save } = useSave();

  const update = (key: number, patch: Partial<Entry>) => setEntries((all) => all.map((e) => (e.key === key ? { ...e, ...patch } : e)));

  const addPayment = (entry: Entry) =>
    setEntries((all) => {
      const at = all.findIndex((e) => e.key === entry.key) + 1;
      const key = Math.max(...all.map((e) => e.key)) + 1;
      return [...all.slice(0, at), { key, lineId: entry.lineId, method: entry.method, raw: "" }, ...all.slice(at)];
    });

  const filled = entries.filter((e) => e.raw.trim() !== "");
  const usdOf = (e: Entry) => {
    const amount = parseAmount(e.raw);
    if (amount == null || (METHODS[e.method].currency === "VES" && !rate)) return null;
    return cents(toUsd(amount, e.method, rate ?? 1));
  };
  const total = cents(filled.reduce((acc, e) => acc + (usdOf(e) ?? 0), 0));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (filled.some((e) => !parseAmount(e.raw))) { setError("Hay un monto que no se entiende. Usa por ejemplo 15 o 9.484,64"); return; }
    if (isCredit && filled.length === 0) { setError("Escribe cuánto queda debiendo"); return; }
    save(
      () => saveVisit({
        id: visit?.id ?? null,
        day,
        description,
        is_credit: isCredit,
        charges: filled.map((e) => ({ line_id: e.lineId, method: e.method, amount: parseAmount(e.raw)! })),
      }),
      () => {
        if (!visit) { setDescription(""); setIsCredit(false); setEntries(initialEntries(lines)); }
        onDone?.();
      }
    );
  };

  const fieldId = `sal-desc-${visit?.id ?? "nueva"}`;
  return (
    <form onSubmit={submit} className="sal-form">
      <div className="fld">
        <label htmlFor={fieldId}>Clienta y servicio</label>
        <input id={fieldId} required maxLength={160} autoComplete="off" placeholder="Carla M.S + P.S" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="sal-entries">
        {entries.map((entry, i) => {
          const name = lines.find((l) => l.id === entry.lineId)?.name ?? "";
          const first = entries[i - 1]?.lineId !== entry.lineId;
          const last = entries[i + 1]?.lineId !== entry.lineId;
          const usd = usdOf(entry);
          return (
            <div key={entry.key} className="sal-entry">
              <span className="sal-entry-name">{first ? name : ""}</span>
              <AmountInput label={`Monto de ${name}`} symbol={methodSymbol(entry.method)} value={entry.raw} onChange={(raw) => update(entry.key, { raw })} />
              <MethodSelect label={`Método de pago de ${name}`} value={entry.method} onChange={(method) => update(entry.key, { method })} />
              <span className="sal-entry-usd">
                {entry.raw.trim() !== "" && METHODS[entry.method].currency === "VES" && (usd == null ? "?" : `= ${formatUsd(usd)}`)}
                {last && entry.raw.trim() !== "" && <button type="button" className="adm-link-btn" onClick={() => addPayment(entry)}>+ otro pago</button>}
              </span>
            </div>
          );
        })}
      </div>
      <label className="adm-check"><input type="checkbox" checked={isCredit} disabled={pending} onChange={(e) => setIsCredit(e.target.checked)} /> Queda pendiente de pago</label>
      {error && <p className="fld-err">{error}</p>}
      <div className="sal-form-foot">
        <span>Total <strong>{formatUsd(total)}</strong></span>
        <span className="adm-row-actions">
          {onDone && <button type="button" className="btn-ghost" disabled={pending} onClick={onDone}>Cancelar</button>}
          <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Guardando…" : visit ? "Guardar cambios" : "Agregar"}</button>
        </span>
      </div>
    </form>
  );
}
