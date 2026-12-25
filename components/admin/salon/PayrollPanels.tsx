"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { closeWeek, deleteAdvance, reopenPayroll, saveAdvance } from "@/app/admin/(panel)/salon/actions";
import { dayMonth, lastWorkday, longDay, shortDay } from "@/lib/salon/dates";
import { formatMoney, formatUsd, parseAmount } from "@/lib/salon/money";
import { DEFAULT_METHOD, METHODS, type Advance, type Method, type PayrollRow, type Worker } from "@/lib/salon/types";
import { DaySelect } from "./CashForms";
import { DeleteButton } from "./DeleteButton";
import { AmountInput, MethodSelect, methodSymbol } from "./MoneyFields";
import { useSave } from "./useSave";

type AdvanceProps = { days: string[]; workers: Worker[]; advances: Advance[] };

export function AdvancePanel({ days, workers, advances }: AdvanceProps) {
  const eligible = workers.filter((w) => w.active && !w.is_owner);
  const [day, setDay] = useState(lastWorkday(days) ?? "");
  const [workerId, setWorkerId] = useState(eligible[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [raw, setRaw] = useState("");
  const [method, setMethod] = useState<Method>(DEFAULT_METHOD);
  const { error, setError, pending, save } = useSave();
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? "—";

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseAmount(raw);
    if (!amount) { setError("Escribe un monto válido"); return; }
    save(() => saveAdvance({ day, worker_id: workerId, note, method, amount }), () => { setNote(""); setRaw(""); });
  };

  return (
    <section className="adm-panel">
      <h2>Vales</h2>
      {days.length > 0 && eligible.length > 0 && (
        <form className="sal-form" onSubmit={submit}>
          <div className="sal-inline">
            <select className="adm-input" aria-label="Empleada" value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
              {eligible.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <DaySelect days={days} value={day} onChange={setDay} />
            <AmountInput label="Monto del vale" symbol={methodSymbol(method)} value={raw} onChange={setRaw} />
            <MethodSelect label="Cómo se entregó el vale" value={method} onChange={setMethod} />
            <input className="adm-input" aria-label="Nota del vale" maxLength={160} placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn-primary" type="submit" disabled={pending}>{pending ? "Guardando…" : "Agregar"}</button>
          </div>
          {error && <p className="fld-err">{error}</p>}
        </form>
      )}
      {advances.length === 0 ? <p className="adm-muted sal-gap">Sin vales esta semana.</p> : (
        <ul className="adm-list sal-gap">
          {advances.map((a) => (
            <li key={a.id}>
              <span className="sal-item"><span className="adm-strong">{nameOf(a.worker_id)}</span><small className="adm-muted">{shortDay(a.day)} · {METHODS[a.method].label}{a.note && ` · ${a.note}`}</small></span>
              <strong>{formatMoney(a.amount, METHODS[a.method].currency)}</strong>
              {days.includes(a.day) && <DeleteButton what={`vale de ${nameOf(a.worker_id)}`} action={() => deleteAdvance(a.id)} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type CloseProps = { week: string; through: string; openDays: string[]; rows: PayrollRow[]; payDays: string[] };

export function ClosePanel({ week, through, openDays, rows, payDays }: CloseProps) {
  const router = useRouter();
  const [methods, setMethods] = useState<Record<string, Method>>({});
  const [paidOn, setPaidOn] = useState(payDays.at(-1)!);
  const [withdrawCash, setWithdrawCash] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const { error, pending, save } = useSave();
  const methodOf = (id: string) => methods[id] ?? DEFAULT_METHOD;

  const submit = () =>
    save(() => closeWeek({ week, through, paidOn, withdrawCash, payments: rows.map((r) => ({ worker_id: r.worker_id, method: methodOf(r.worker_id), expectedNet: r.net_usd })) }));

  return (
    <section className="adm-panel">
      <h2>Cerrar y pagar</h2>
      <div className="sal-form">
        <div className="sal-inline"><span className="adm-muted">Pagar hasta</span><DaySelect label="Último día a pagar" days={openDays} value={through} onChange={(d) => { setConfirming(false); router.push(`/admin/salon/nomina?semana=${week}&hasta=${d}`, { scroll: false }); }} /></div>
        <div className="sal-inline"><span className="adm-muted">Fecha de pago</span><DaySelect label="Fecha de pago" days={payDays} value={paidOn} onChange={setPaidOn} /></div>
        <ul className="adm-list">
          {rows.map((r) => (
            <li key={r.worker_id}>
              <span className="sal-item"><span className="adm-strong">{r.worker_name}</span>{r.net_usd < 0 && <small className="adm-muted">Queda debiendo; se descuenta en el próximo pago</small>}</span>
              <strong>{formatUsd(r.net_usd)}</strong>
              {r.net_usd > 0 && <MethodSelect label={`Cómo se le paga a ${r.worker_name}`} value={methodOf(r.worker_id)} onChange={(m) => setMethods((all) => ({ ...all, [r.worker_id]: m }))} />}
            </li>
          ))}
        </ul>
        <div className="sal-withdraw">
          <label className="adm-check"><input type="checkbox" checked={withdrawCash} disabled={pending} onChange={(e) => setWithdrawCash(e.target.checked)} /> Retiré el efectivo de la caja</label>
          <small className="adm-muted">{withdrawCash ? "La caja queda en 0 en dólares y bolívares. Desmárcala si dejas dinero para dar vuelto." : "El efectivo sigue contando en la caja."}</small>
        </div>
        {error && <p className="fld-err">{error}</p>}
        {confirming ? (
          <div className="adm-delete-box">
            <p className="adm-strong">Se registrarán los pagos del {longDay(paidOn)} y quedará bloqueado todo hasta el {longDay(through)}. Los días siguientes siguen abiertos.{withdrawCash && " La caja quedará en 0."}</p>
            <div className="adm-row-actions">
              <button type="button" className="btn-primary" disabled={pending} onClick={submit}>{pending ? "Cerrando…" : `Sí, cerrar hasta el ${dayMonth(through)}`}</button>
              <button type="button" className="btn-ghost" disabled={pending} onClick={() => setConfirming(false)}>Cancelar</button>
            </div>
          </div>
        ) : <button type="button" className="btn-primary" onClick={() => setConfirming(true)}>{`Cerrar hasta el ${dayMonth(through)}`}</button>}
      </div>
    </section>
  );
}

export function ReopenButton({ through }: { through: string }) {
  const [asking, setAsking] = useState(false);
  const { error, pending, save } = useSave();
  if (!asking) return <button type="button" className="btn-mini ghost" onClick={() => setAsking(true)}>Reabrir</button>;
  return (
    <div className="adm-delete-box">
      <p className="adm-strong">Al reabrir se borran los pagos y el retiro de efectivo registrados en este cierre, y hay que cerrarlo otra vez.</p>
      {error && <p className="fld-err">{error}</p>}
      <div className="adm-row-actions">
        <button type="button" className="btn-mini danger-solid" disabled={pending} onClick={() => save(() => reopenPayroll(through))}>{pending ? "Reabriendo…" : "Sí, reabrir"}</button>
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => setAsking(false)}>Cancelar</button>
      </div>
    </div>
  );
}
