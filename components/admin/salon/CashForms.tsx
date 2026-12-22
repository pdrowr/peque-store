"use client";

import { useState } from "react";
import { deleteExpense, saveCashCount, saveExpense } from "@/app/admin/(panel)/salon/actions";
import type { CashDay } from "@/lib/salon/calc";
import { lastWorkday, longDay, shortDay } from "@/lib/salon/dates";
import { amountToInput, formatMoney, formatUsd, formatVes, parseAmount } from "@/lib/salon/money";
import { DEFAULT_METHOD, METHODS, type Expense, type Method } from "@/lib/salon/types";
import { DeleteButton } from "./DeleteButton";
import { AmountInput, MethodSelect, methodSymbol } from "./MoneyFields";
import { useSave } from "./useSave";

export function DaySelect({ days, value, onChange }: { days: string[]; value: string; onChange: (day: string) => void }) {
  return (
    <select className="adm-input" aria-label="Día" value={value} onChange={(e) => onChange(e.target.value)}>
      {days.map((d) => <option key={d} value={d}>{longDay(d)}</option>)}
    </select>
  );
}

export function ExpensePanel({ days, expenses }: { days: string[]; expenses: Expense[] }) {
  const [day, setDay] = useState(lastWorkday(days));
  const [description, setDescription] = useState("");
  const [raw, setRaw] = useState("");
  const [method, setMethod] = useState<Method>(DEFAULT_METHOD);
  const { error, setError, pending, save } = useSave();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseAmount(raw);
    if (!amount) { setError("Escribe un monto válido"); return; }
    save(() => saveExpense({ day, description, method, amount }), () => { setDescription(""); setRaw(""); });
  };

  return (
    <section className="adm-panel">
      <h2>Gastos</h2>
      <form className="sal-form" onSubmit={submit}>
        <div className="fld"><label htmlFor="sal-gasto">Descripción</label><input id="sal-gasto" required maxLength={160} autoComplete="off" placeholder="Acetona, algodón…" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        <div className="sal-inline">
          <DaySelect days={days} value={day} onChange={setDay} />
          <AmountInput label="Monto del gasto" symbol={methodSymbol(method)} value={raw} onChange={setRaw} />
          <MethodSelect label="Método de pago del gasto" value={method} onChange={setMethod} />
          <button className="btn-primary" type="submit" disabled={pending}>{pending ? "Guardando…" : "Agregar"}</button>
        </div>
        {error && <p className="fld-err">{error}</p>}
      </form>
      {expenses.length === 0 ? <p className="adm-muted sal-gap">Sin gastos esta semana.</p> : (
        <ul className="adm-list sal-gap">
          {expenses.map((e) => (
            <li key={e.id}>
              <span className="sal-item"><span className="adm-strong">{e.description}</span><small className="adm-muted">{shortDay(e.day)} · {METHODS[e.method].label}</small></span>
              <strong>{formatMoney(e.amount, METHODS[e.method].currency)}</strong>
              <DeleteButton what={e.description} action={() => deleteExpense(e.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const countToInput = (n: number | null) => (n == null ? "" : amountToInput(n));

export function CashCountPanel({ cash }: { cash: CashDay[] }) {
  const [day, setDay] = useState(lastWorkday(cash.map((c) => c.day)));
  const current = cash.find((c) => c.day === day)!;
  return (
    <section className="adm-panel">
      <h2>Contar efectivo</h2>
      <DaySelect days={cash.map((c) => c.day)} value={day} onChange={setDay} />
      <CashCountForm key={`${day}-${current.usd.counted}-${current.ves.counted}`} current={current} />
    </section>
  );
}

function CashCountForm({ current }: { current: CashDay }) {
  const [usd, setUsd] = useState(countToInput(current.usd.counted));
  const [ves, setVes] = useState(countToInput(current.ves.counted));
  const { error, setError, pending, save } = useSave();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const read = (raw: string) => (raw.trim() === "" ? null : parseAmount(raw) ?? NaN);
    const [countedUsd, countedVes] = [read(usd), read(ves)];
    if (Number.isNaN(countedUsd) || Number.isNaN(countedVes)) { setError("Escribe montos válidos"); return; }
    save(() => saveCashCount({ day: current.day, usd: countedUsd, ves: countedVes }));
  };

  return (
    <form className="sal-form" onSubmit={submit}>
      <div className="sal-count">
        <AmountInput label="Dólares contados" symbol="$" value={usd} onChange={setUsd} />
        <small className="adm-muted">Debería haber {formatUsd(current.usd.expected)}</small>
        <AmountInput label="Bolívares contados" symbol="Bs" value={ves} onChange={setVes} />
        <small className="adm-muted">Debería haber {formatVes(current.ves.expected)}</small>
      </div>
      {error && <p className="fld-err">{error}</p>}
      <button className="btn-primary" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar conteo"}</button>
      <p className="adm-muted">Cuenta al final del día. El día siguiente parte de lo contado.</p>
    </form>
  );
}
