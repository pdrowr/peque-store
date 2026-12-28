"use client";

import Link from "next/link";
import { useState } from "react";
import { saveVisit } from "@/app/admin/(panel)/salon/actions";
import { ClientPicker } from "@/components/booking/ClientPicker";
import type { KnownClient, PickedClient } from "@/lib/agenda/clients";
import { amountToInput, cents, formatUsd, formatVes, fromUsd, parseAmount, toUsd } from "@/lib/salon/money";
import { feetPartners, splitFeet } from "@/lib/salon/splitFeet";
import { DEFAULT_METHOD, METHODS, type Charge, type Method, type Visit } from "@/lib/salon/types";
import { describeVisit, isFromAgenda, serviceText } from "@/lib/salon/visitClient";
import { AmountInput, MethodSelect } from "./MoneyFields";
import { useSave } from "./useSave";

export type LineOption = { id: string; name: string; label: string; active: boolean };
type Entry = { key: number; lineId: string; method: Method; raw: string; saved?: Charge };

type Props = { day: string; rate: number | null; lines: LineOption[]; clients: KnownClient[]; visit?: Visit; onDone?: () => void };

const isVes = (method: Method) => METHODS[method].currency === "VES";
const chargeToInput = (charge: Charge, rate: number | null) => amountToInput(cents(toUsd(charge.amount, charge.method, rate ?? 1)));

function initialEntries(lines: LineOption[], rate: number | null, visit?: Visit): Entry[] {
  return lines
    .flatMap((line) => {
      const charges = visit?.salon_charges.filter((c) => c.line_id === line.id) ?? [];
      if (charges.length > 0) return charges.map((c) => ({ lineId: line.id, method: c.method, raw: chargeToInput(c, rate), saved: c }));
      return line.active ? [{ lineId: line.id, method: DEFAULT_METHOD, raw: "" }] : [];
    })
    .map((entry, key) => ({ ...entry, key }));
}

export function VisitForm({ day, rate, lines, clients, visit, onDone }: Props) {
  const saved = visit?.client_name ? { name: visit.client_name, phone: visit.client_phone ?? null, isNew: false } : null;
  const [client, setClient] = useState<PickedClient | null>(saved);
  const [picking, setPicking] = useState(false);
  const [description, setDescription] = useState(visit ? (saved ? serviceText(visit.description, saved.name) : visit.description) : "");
  const [entries, setEntries] = useState(() => initialEntries(lines, rate, visit));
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
  const amountOf = (e: Entry) => {
    // Converting a saved Bs amount to dollars and back would shift it by some cents.
    if (e.saved && isVes(e.saved.method) === isVes(e.method) && e.raw === chargeToInput(e.saved, rate)) return e.saved.amount;
    const usd = parseAmount(e.raw);
    return usd == null || (isVes(e.method) && !rate) ? null : fromUsd(usd, e.method, rate ?? 1);
  };
  const total = cents(filled.reduce((acc, e) => acc + (parseAmount(e.raw) ?? 0), 0));

  const pick = (next: PickedClient | null) => {
    setClient(next);
    setPicking(!next);
    if (next && !client) setDescription(serviceText(description, next.name));
  };
  const typeInstead = () => { setClient(null); setPicking(false); };
  const booked = client && clients.find((c) => c.client_name === client.name && c.client_phone === client.phone)?.next_visit === day;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (filled.some((e) => !parseAmount(e.raw))) { setError("Hay un precio que no se entiende. Escríbelo en dólares, por ejemplo 15 o 15,50"); return; }
    if (filled.some((e) => amountOf(e) == null)) { setError("Falta la tasa del día para convertir a bolívares."); return; }
    if (picking) { setError("Elige la clienta, o toca «Escribir sin elegir»."); return; }
    const text = client ? describeVisit(client.name, description, filled.map((e) => lines.find((l) => l.id === e.lineId)?.label ?? "")) : description;
    if (client && text === client.name.trim()) { setError("Escribe el servicio o un precio."); return; }
    if (isCredit && filled.length === 0) { setError("Escribe cuánto queda debiendo"); return; }
    save(
      () => saveVisit({
        id: visit?.id ?? null,
        day,
        description: text,
        client: client && { name: client.name, phone: client.phone },
        is_credit: isCredit,
        charges: filled.map((e) => ({ line_id: e.lineId, method: e.method, amount: amountOf(e)! })),
      }),
      () => {
        if (!visit) { setDescription(""); setClient(null); setIsCredit(false); setEntries(initialEntries(lines, rate)); }
        onDone?.();
      }
    );
  };

  const fieldId = `sal-desc-${visit?.id ?? "nueva"}`;
  return (
    <form onSubmit={submit} className="sal-form">
      {(client || picking) && <ClientPicker title="¿Quién vino?" clients={clients} picked={client} onPick={pick} />}
      {picking && <button type="button" className="adm-link-btn sal-type" onClick={typeInstead}>Escribir sin elegir</button>}
      {booked && !visit && <p className="adm-muted">{client.name} tiene una cita este día. Si es esta visita, pásala al Diario <Link href={`/admin/salon/agenda?dia=${day}`}>desde la agenda</Link> para no contarla dos veces.</p>}
      {!client && !picking && !(visit && isFromAgenda(visit)) && <button type="button" className="btn-mini ghost sal-pick" onClick={() => setPicking(true)}>Elegir clienta de la lista</button>}
      <div className="fld" hidden={picking}>
        <label htmlFor={fieldId}>{client ? "Servicio (opcional)" : "Clienta y servicio"}</label>
        <input id={fieldId} required={!client && !picking} maxLength={client ? 78 : 160} autoComplete="off" placeholder={client ? "M.S + P.S" : "Carla M.S + P.S"} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="sal-entries">
        {entries.map((entry, i) => {
          const name = lines.find((l) => l.id === entry.lineId)?.name ?? "";
          const first = entries[i - 1]?.lineId !== entry.lineId;
          const last = entries[i + 1]?.lineId !== entry.lineId;
          const amount = amountOf(entry);
          const partners = last ? feetPartners(entries, lines, entry.lineId) : [];
          return (
            <div key={entry.key} className="sal-entry">
              <span className="sal-entry-name">{first ? name : ""}</span>
              <AmountInput label={`Precio en dólares de ${name}`} symbol="$" value={entry.raw} onChange={(raw) => update(entry.key, { raw })} />
              <MethodSelect label={`Método de pago de ${name}`} value={entry.method} onChange={(method) => update(entry.key, { method })} />
              <span className="sal-entry-usd">
                {entry.raw.trim() !== "" && isVes(entry.method) && (amount == null ? "?" : `= ${formatVes(amount)}`)}
                {last && entry.raw.trim() !== "" && <button type="button" className="adm-link-btn" onClick={() => addPayment(entry)}>+ otro pago</button>}
              </span>
              {partners.length > 0 && (
                <select className="adm-input sal-split" aria-label={`Dividir ${name} con otra persona`} value="" onChange={(e) => setEntries((all) => splitFeet(all, entry.lineId, e.target.value))}>
                  <option value="" disabled>¿Lo hicieron entre dos? Dividir con…</option>
                  {partners.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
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
