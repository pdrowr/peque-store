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

export function DaySelect({ days, value, onChange, label = "Día" }: { label?: string; days: string[]; value: string; onChange: (day: string) => void }) {
  return (
    <select className="adm-input" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {days.map((d) => <option key={d} value={d}>{longDay(d)}</option>)}
    </select>
  );
}

function ExpenseForm({ days, expense, onDone }: { days: string[]; expense?: Expense; onDone?: () => void }) {
  const [day, setDay] = useState(expense?.day ?? lastWorkday(days));
  const [description, setDescription] = useState(expense?.description ?? "");
  const [raw, setRaw] = useState(expense ? amountToInput(expense.amount) : "");
  const [method, setMethod] = useState<Method>(expense?.method ?? DEFAULT_METHOD);
  const { error, setError, pending, save } = useSave();
  const fieldId = `sal-gasto-${expense?.id ?? "nuevo"}`;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseAmount(raw);
    if (!amount) { setError("Escribe un monto válido"); return; }
    save(() => saveExpense({ id: expense?.id ?? null, day, description, method, amount }), onDone ?? (() => { setDescription(""); setRaw(""); }));
  };

  return (
    <form className={expense ? "sal-form sal-settle" : "sal-form"} onSubmit={submit}>
      <div className="fld"><label htmlFor={fieldId}>Descripción</label><input id={fieldId} required maxLength={160} autoComplete="off" placeholder="Acetona, algodón…" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      <div className="sal-inline">
        <DaySelect days={days} value={day} onChange={setDay} />
        <AmountInput label="Monto del gasto" symbol={methodSymbol(method)} value={raw} onChange={setRaw} />
        <MethodSelect label="Método de pago del gasto" value={method} onChange={setMethod} />
        {!expense && <button className="btn-primary" type="submit" disabled={pending}>{pending ? "Guardando…" : "Agregar"}</button>}
      </div>
      {error && <p className="fld-err">{error}</p>}
      {expense && (
        <div className="adm-row-actions">
          <button type="submit" className="btn-mini" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
          <button type="button" className="btn-mini ghost" disabled={pending} onClick={onDone}>Cancelar</button>
        </div>
      )}
    </form>
  );
}

export function ExpensePanel({ days, expenses }: { days: string[]; expenses: Expense[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <section className="adm-panel">
      <h2>Gastos</h2>
      <ExpenseForm days={days} />
      {expenses.length === 0 ? <p className="adm-muted sal-gap">Sin gastos esta semana.</p> : (
        <ul className="adm-list sal-gap">
          {expenses.map((e) => (
            <li key={e.id}>
              {editing === e.id ? <ExpenseForm days={days} expense={e} onDone={() => setEditing(null)} /> : (
                <>
                  <span className="sal-item"><span className="adm-strong">{e.description}</span><small className="adm-muted">{shortDay(e.day)} · {METHODS[e.method].label}</small></span>
                  <strong>{formatMoney(e.amount, METHODS[e.method].currency)}</strong>
                  <span className="adm-row-actions">
                    <button type="button" className="btn-mini ghost" aria-label={`Editar ${e.description}`} onClick={() => setEditing(e.id)}>Editar</button>
                    <DeleteButton what={e.description} action={() => deleteExpense(e.id)} />
                  </span>
                </>
              )}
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
      {current.withdrawn && <p className="adm-muted">Este día se retiró el efectivo al cerrar la nómina.</p>}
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
