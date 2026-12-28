"use client";

import { useState } from "react";
import { saveAppointmentServices } from "@/app/admin/(panel)/salon/agenda/actions";
import { totalUsd } from "@/lib/agenda/messages";
import { MAX_QUANTITY, quantityOf, toItems, type Quantities } from "@/lib/agenda/services";
import type { GroupedAppointment, Service } from "@/lib/agenda/types";
import { FEET, sharesSlot, splitVisit } from "@/lib/agenda/visit";
import { formatUsd, halves, sum } from "@/lib/salon/money";
import type { Line, Worker } from "@/lib/salon/types";
import { useSave } from "../salon/useSave";

type Props = { parts: GroupedAppointment[]; workers: Worker[]; lines: Line[]; services: Service[]; busyWorkers: string[]; feetWorkerId: string | null; onDone: () => void };

export function VisitServices({ parts, workers, lines, services, busyWorkers, feetWorkerId, onDone }: Props) {
  const booked = parts.flatMap((p) => p.items.map((i) => ({ ...i, worker_id: p.worker_id })));
  const bookedShares = (id: string) => booked.filter((i) => i.service_id === id);
  const [serviceIds, setServiceIds] = useState(() => [...new Set(booked.flatMap((i) => i.service_id ?? []))]);
  const [quantities, setQuantities] = useState<Quantities>(() => Object.fromEntries(booked.map((i) => [i.service_id, i.quantity])));
  const [people, setPeople] = useState<Record<string, string>>({});
  const [helperChoice, setHelperChoice] = useState<string | null>(null);
  const { error, pending, save } = useSave();

  const options = services
    .filter((s) => s.active || bookedShares(s.id).length > 0)
    .map((s) => {
      const shares = bookedShares(s.id);
      return {
        ...s,
        price_usd: shares.length > 0 ? sum(shares.map((i) => i.price_usd)) / shares[0].quantity : s.price_usd,
        worker_ids: workers.filter((w) => w.active && lines.some((l) => l.active && l.worker_id === w.id && s.line_ids.includes(l.id))).map((w) => w.id),
      };
    })
    .sort((a, b) => Number(a.is_addon) - Number(b.is_addon));
  const chosen = options.filter((s) => serviceIds.includes(s.id));
  const assigned = splitVisit(chosen, null).map((items) => {
    const lead = items.find((s) => !s.is_addon) ?? items[0];
    const able = workers.filter((w) => items.every((s) => s.worker_ids.includes(w.id)));
    const did = (id: string) => items.filter((s) => bookedShares(s.id).some((i) => i.worker_id === id)).length;
    const [before] = booked.map((i) => i.worker_id).filter(did).sort((a, b) => did(b) - did(a));
    const workerId = [people[lead.category], before].find((id) => able.some((w) => w.id === id)) ?? "";
    return { category: lead.category, items, able, workerId };
  });
  const feet = assigned.find((p) => p.category === FEET);
  const feetServices = feet?.items.filter((s) => s.category === FEET) ?? [];
  const helpers = workers.filter((w) => w.id !== feet?.workerId && feetServices.every((s) => s.worker_ids.includes(w.id)));
  const bookedHelper = feetServices.flatMap((s) => bookedShares(s.id)).find((i) => i.is_split && i.worker_id !== feet?.workerId)?.worker_id;
  const helperId = [helperChoice ?? bookedHelper].find((id) => helpers.some((w) => w.id === id)) ?? "";
  const feetUsd = toItems(feetServices, quantities).map((s) => halves(s.price_usd));
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name;
  const isBusy = (items: typeof chosen, id: string) => busyWorkers.includes(id) && !sharesSlot(items, id, feetWorkerId);
  const toggle = (id: string) => setServiceIds((ids) => (ids.includes(id) ? ids.filter((s) => s !== id) : [...ids, id]));
  const ready = assigned.length > 0 && assigned.every((p) => p.workerId);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const items = assigned.flatMap((p) => p.items.flatMap((s) =>
      [p.workerId, ...(helperId && feetServices.includes(s) ? [helperId] : [])].map((worker_id) => ({ service_id: s.id, worker_id, quantity: quantityOf(s, quantities) }))
    ));
    save(() => saveAppointmentServices({ id: parts[0].id, items }), onDone);
  };

  return (
    <form className="sal-form" onSubmit={submit}>
      <ul className="ag-visit-list">
        {options.map((s) => {
          const on = serviceIds.includes(s.id);
          return (
            <li key={s.id}>
              <label className="adm-check"><input type="checkbox" checked={on} onChange={() => toggle(s.id)} /> {s.name}</label>
              {on && s.per_unit && (
                <select className="adm-input" aria-label={`Cantidad de ${s.name}`} value={quantityOf(s, quantities)} onChange={(e) => setQuantities((all) => ({ ...all, [s.id]: Number(e.target.value) }))}>
                  {Array.from({ length: MAX_QUANTITY }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
              )}
              <strong>{formatUsd(s.price_usd)}</strong>
            </li>
          );
        })}
      </ul>
      {assigned.map((p) => (
        <label key={p.category} className="ag-field">
          <span className="ag-label">Quién hace {p.category.toLowerCase()}</span>
          <select className="adm-input" required value={p.workerId} onChange={(e) => setPeople((all) => ({ ...all, [p.category]: e.target.value }))}>
            <option value="" disabled>{p.able.length > 0 ? "Elige a la persona" : "Nadie hace todo lo elegido"}</option>
            {p.able.map((w) => <option key={w.id} value={w.id} disabled={isBusy(p.items, w.id)}>{w.name}{isBusy(p.items, w.id) && " (ocupada a esa hora)"}</option>)}
          </select>
        </label>
      ))}
      {feet?.workerId && helpers.length > 0 && (
        <label className="ag-field">
          <span className="ag-label">Segunda persona en pies (opcional)</span>
          <select className="adm-input" value={helperId} onChange={(e) => setHelperChoice(e.target.value)}>
            <option value="">Nadie más, los hace {nameOf(feet.workerId)}</option>
            {helpers.map((w) => <option key={w.id} value={w.id} disabled={isBusy(feetServices, w.id)}>{w.name}{isBusy(feetServices, w.id) && " (ocupada a esa hora)"}</option>)}
          </select>
          {helperId && <small className="adm-muted">Los pies se dividen: {formatUsd(sum(feetUsd.map(([first]) => first)))} para {nameOf(feet.workerId)} y {formatUsd(sum(feetUsd.map(([, second]) => second)))} para {nameOf(helperId)}.</small>}
        </label>
      )}
      <p className="sal-total"><span>Total</span> <strong>{formatUsd(totalUsd(toItems(chosen, quantities)))}</strong></p>
      {error && <p className="fld-err" role="alert">{error}</p>}
      <div className="ag-foot">
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={onDone}>Volver</button>
        <button type="submit" className="btn-primary ok" disabled={pending || !ready}>{pending ? "Guardando…" : "Guardar servicios"}</button>
      </div>
    </form>
  );
}
