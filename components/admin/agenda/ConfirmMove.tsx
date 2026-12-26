"use client";

import { useEffect, useRef } from "react";
import { moveAppointment } from "@/app/admin/(panel)/salon/agenda/actions";
import type { Drop } from "@/lib/agenda/drag";
import { formatClock } from "@/lib/agenda/time";
import type { GroupedAppointment } from "@/lib/agenda/types";
import { longDay } from "@/lib/salon/dates";
import { useSave } from "../salon/useSave";

type Props = { appointment: GroupedAppointment; drop: Drop; partnerName?: string; nameOf: (workerId: string) => string; onClose: () => void };

export function ConfirmMove({ appointment: { id, day, client_name, worker_id, starts, ends }, drop, partnerName, nameOf, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { error, pending, save } = useSave();
  useEffect(() => { dialog.current?.showModal(); }, []);
  const confirm = () => save(() => moveAppointment({ id, worker_id: drop.workerId, day, starts: drop.starts }), onClose);

  return (
    <dialog ref={dialog} className="ag-confirm" aria-labelledby="ag-confirm-title" onCancel={(e) => { e.preventDefault(); if (!pending) onClose(); }}>
      <h2 id="ag-confirm-title">¿Mover la cita de {client_name}?</h2>
      <p className="adm-muted ag-cap">{longDay(day)}</p>
      <dl>
        <div><dt>Ahora</dt><dd>{formatClock(starts)} a {formatClock(ends)}, con {nameOf(worker_id)}</dd></div>
        <div><dt>Pasa a</dt><dd><strong>{formatClock(drop.starts)} a {formatClock(drop.ends)}, con {nameOf(drop.workerId)}</strong></dd></div>
      </dl>
      {partnerName && drop.starts !== starts && <p className="adm-muted">La parte de {partnerName} también pasa a las {formatClock(drop.starts)}.</p>}
      {error && <p className="fld-err" role="alert">{error}</p>}
      <div className="ag-confirm-actions">
        <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>No, dejarla igual</button>
        <button type="button" className="btn-primary" autoFocus disabled={pending} onClick={confirm}>{pending ? "Moviendo…" : "Sí, mover"}</button>
      </div>
    </dialog>
  );
}
