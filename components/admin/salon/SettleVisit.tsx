"use client";

import { useState } from "react";
import { settleVisit, unsettleVisit } from "@/app/admin/(panel)/salon/actions";
import { today as currentDay } from "@/lib/salon/dates";
import { amountToInput, cents, formatUsd, parseAmount, toUsd } from "@/lib/salon/money";
import { METHODS, type Method } from "@/lib/salon/types";
import { AmountInput, MethodSelect, methodSymbol } from "./MoneyFields";
import { useSave } from "./useSave";

type Props = { id: string; name: string; serviceDay: string; debtUsd: number; rate: number | null; initialMethod: Method };

export function SettleVisit({ id, name, serviceDay, debtUsd, rate, initialMethod }: Props) {
  const today = currentDay();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(today);
  const [method, setMethod] = useState<Method>(initialMethod);
  const [typed, setTyped] = useState<string | null>(null);
  const { error, setError, pending, save } = useSave();

  if (!open) return <button type="button" className="btn-mini" aria-label={`Registrar pago de ${name}`} onClick={() => setOpen(true)}>Registrar pago</button>;

  const inDollars = METHODS[method].currency === "USD";
  const suggested = inDollars ? debtUsd : rate && cents(debtUsd * rate);
  const raw = typed ?? (suggested ? amountToInput(suggested) : "");
  const amount = parseAmount(raw);
  const received = amount && (inDollars || rate) ? cents(toUsd(amount, method, rate ?? 1)) : null;

  const pickMethod = (next: Method) => {
    if (METHODS[next].currency !== METHODS[method].currency) setTyped(null);
    setMethod(next);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!amount) { setError("Escribe un monto válido"); return; }
    save(() => settleVisit({ id, day, method, amount }));
  };

  return (
    <form className="sal-form sal-settle" onSubmit={submit}>
      <div className="sal-inline">
        <input className="adm-input" type="date" required aria-label="Fecha del pago" min={serviceDay} max={today} value={day} onChange={(e) => setDay(e.target.value)} />
        <AmountInput label={`Monto pagado por ${name}`} symbol={methodSymbol(method)} value={raw} onChange={setTyped} />
        <MethodSelect label="Método de pago" value={method} onChange={pickMethod} />
      </div>
      {received != null && received < debtUsd && <p className="adm-muted">Es menos de los {formatUsd(debtUsd)} que debe. Al guardar, la deuda quedará saldada.</p>}
      {error && <p className="fld-err">{error}</p>}
      <div className="adm-row-actions">
        <button type="submit" className="btn-mini" disabled={pending}>{pending ? "Guardando…" : "Guardar pago"}</button>
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => setOpen(false)}>Cancelar</button>
      </div>
    </form>
  );
}

export function UndoSettlement({ id, name }: { id: string; name: string }) {
  const { error, pending, save } = useSave();
  return (
    <span className="adm-row-actions">
      {error && <span className="fld-err">{error}</span>}
      <button type="button" className="btn-mini ghost" disabled={pending} aria-label={`Deshacer el pago de ${name}`} onClick={() => save(() => unsettleVisit(id))}>{pending ? "Deshaciendo…" : "Deshacer pago"}</button>
    </span>
  );
}
