"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { approveAppointment, cancelAppointment, completeAppointment, markNoShow, moveAppointment, rejectAppointment, undoNoShow } from "@/app/admin/(panel)/salon/agenda/actions";
import { canAttend } from "@/lib/agenda/drag";
import { appointmentMessage, formatPhone, totalUsd, whatsappLink } from "@/lib/agenda/messages";
import { blocksLabel, shiftsFor, startsOf, type Schedule } from "@/lib/agenda/slots";
import { formatClock } from "@/lib/agenda/time";
import { STATUS_LABEL, type AppointmentStatus, type Exception, type GroupedAppointment, type Service, type WorkerHours } from "@/lib/agenda/types";
import type { ClientAlert } from "@/lib/agenda/clients";
import { isInstalled } from "@/lib/push/device";
import { FEET, joinNames, wholeVisit } from "@/lib/agenda/visit";
import { formatUsd } from "@/lib/salon/money";
import { DEFAULT_METHOD, type Line, type Method, type Worker } from "@/lib/salon/types";
import type { SalonResult } from "@/lib/salon/mutate";
import { MethodSelect } from "../salon/MoneyFields";
import { useSave } from "../salon/useSave";
import { PhoneForm } from "./PhoneForm";
import { VisitServices } from "./VisitServices";

type Props = {
  appointment: GroupedAppointment;
  client: ClientAlert | null;
  partners: GroupedAppointment[];
  workers: Worker[];
  lines: Line[];
  services: Service[];
  schedule: Schedule;
  today: string;
  blocks: number[];
  busyWorkers: string[];
  feetWorkerId: string | null;
  crossed: GroupedAppointment[];
  dayClosed: boolean;
};

export function AppointmentPanel({ appointment, client, partners, workers, lines, services, schedule, blocks, today, busyWorkers, feetWorkerId, crossed, dayClosed }: Props) {
  const router = useRouter();
  const { error, setError, pending, save } = useSave();
  const [day, setDay] = useState(appointment.day);
  const [starts, setStarts] = useState(appointment.starts);
  const [workerId, setWorkerId] = useState(appointment.worker_id);
  const [method, setMethod] = useState<Method>(DEFAULT_METHOD);
  const [isCredit, setIsCredit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [dropping, setDropping] = useState(false);

  const { id, status, client_name, client_phone, items } = appointment;
  const nameOf = (workerKey: string) => workers.find((w) => w.id === workerKey)?.name ?? "—";
  const open = status === "pending" || status === "confirmed";
  const moved = day !== appointment.day || starts !== appointment.starts || workerId !== appointment.worker_id;
  const parts = [appointment, ...partners];
  const partnerNames = joinNames(partners.map((p) => nameOf(p.worker_id)));
  const visit = wholeVisit(parts, nameOf);
  const offeredBy = (id: string) => (day ? startsOf(shiftsFor(id, day, schedule)) : []);
  const times = [...new Set([...blocks, appointment.starts])].sort((a, b) => a - b);
  const outside = moved ? [workerId, ...partners.map((p) => p.worker_id)].filter((id) => !offeredBy(id).includes(starts)) : [];
  const feetPeople = parts.filter((p) => p.items.some((i) => services.find((s) => s.id === i.service_id)?.category === FEET));
  const linkFor = (next: AppointmentStatus) => (client_phone ? whatsappLink(client_phone, appointmentMessage({ ...visit.appointment, status: next }, visit.workerName)) : null);

  const saveAndNotify = (run: () => Promise<SalonResult>, next: AppointmentStatus) => {
    const link = linkFor(next);
    // Browsers block a window opened after the save finishes, so it is opened with the click and filled in later.
    const installed = isInstalled();
    const chat = link && !installed ? window.open("", "_blank") : null;
    save(async () => {
      const result = await run().catch((e) => { chat?.close(); throw e; });
      if (link && installed && result.ok) window.location.href = link;
      if (!chat || !link) return result;
      if (result.ok) { chat.opener = null; chat.location.href = link; } else chat.close();
      return result;
    });
  };

  const move = (event: React.FormEvent) => {
    event.preventDefault();
    if (!day) { setError("Escribe el día."); return; }
    save(() => moveAppointment({ id, worker_id: workerId, day, starts }), () => { if (day !== appointment.day) router.push(`/admin/salon/agenda?dia=${day}&cita=${id}`); });
  };

  const notice = !["done", "pending"].includes(status) && linkFor(status);
  const canComplete = status === "confirmed" || (status === "done" && !appointment.visit_id);

  if (editing) {
    return (
      <div className="ag-panel">
        <h2>Servicios de {client_name}</h2>
        <VisitServices parts={parts} workers={workers} lines={lines} services={services} busyWorkers={busyWorkers} feetWorkerId={feetWorkerId} onDone={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div className="ag-panel">
      <div>
        <span className={`ag-state ${status}`}>{STATUS_LABEL[status]}</span>
        <h2>{client_name}</h2>
        <div className="adm-muted">{client_phone ? <a href={`https://wa.me/${client_phone}`} target="_blank" rel="noreferrer">{formatPhone(client_phone)}</a> : "Sin WhatsApp"} <PhoneForm groupId={appointment.group_id} phone={client_phone} /></div>
        <p className="adm-muted">Con {visit.workerName}, {formatClock(appointment.starts)} a {formatClock(visit.appointment.ends)}</p>
        <Link href={`/admin/salon/agenda/clientas/${appointment.group_id}`} className="adm-link-btn ag-file">Ver ficha de la clienta</Link>
      </div>
      {client && (client.note || client.no_shows > 0) && (
        <div className="ag-note">
          {client.no_shows > 0 && <p><strong>Ha faltado {client.no_shows === 1 ? "1 vez" : `${client.no_shows} veces`}</strong></p>}
          {client.note && <p>{client.note}</p>}
        </div>
      )}
      <ul className="adm-list">
        {visit.appointment.items.map((i) => <li key={i.id}><span>{i.name}</span><strong>{formatUsd(i.price_usd)}</strong></li>)}
        <li className="sal-total"><span>Total</span><strong>{formatUsd(totalUsd(visit.appointment.items))}</strong></li>
      </ul>

      {(open || canComplete) && !moved && (visit.appointment.items.some((i) => i.service_id === null)
        ? <p className="adm-muted">Uno de los servicios fue eliminado de la lista, así que esta cita no se puede editar.</p>
        : <button type="button" className="btn-mini ghost" onClick={() => setEditing(true)}>Editar servicios o quién los hace</button>)}

      {open && (
        <form className="ag-move" onSubmit={move}>
          <label className="ag-field wide"><span className="ag-label">Día</span><input className="adm-input" type="date" required value={day} onChange={(e) => setDay(e.target.value)} /></label>
          <label className="ag-field"><span className="ag-label">Hora</span>
            <select className="adm-input" value={starts} onChange={(e) => setStarts(Number(e.target.value))}>
              {times.map((t) => <option key={t} value={t}>{formatClock(t)}</option>)}
            </select>
          </label>
          <label className="ag-field"><span className="ag-label">Con</span>
            <select className="adm-input" value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
              {workers.filter((w) => w.id === appointment.worker_id || (!partners.some((p) => p.worker_id === w.id) && canAttend(w, items, services, lines))).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          {partners.length > 0 && <p className="adm-muted wide">El día y la hora cambian para todas. Para cambiar a {partnerNames}, toca su parte en el calendario.</p>}
          {outside.map((id) => <p key={id} className="adm-muted wide">{nameOf(id)} no tiene ese bloque ese día ({blocksLabel(offeredBy(id))}). Puedes guardarla igual.</p>)}
          {moved && <button type="submit" className="btn-primary wide" disabled={pending}>{pending ? "Guardando…" : "Guardar cambio"}</button>}
        </form>
      )}

      {open && !moved && crossed.length > 0 && <p className="adm-muted"><strong>{nameOf(crossed[0].worker_id)} también tiene a esa hora a {joinNames(crossed.map((a) => a.client_name))}.</strong> Puedes dejarlo así, o cambiar quién hace los pies en «Editar servicios».</p>}

      {error && <p className="fld-err" role="alert">{error}</p>}

      {status === "pending" && !moved && feetPeople.length > 0 && crossed.length === 0 && <p className="adm-muted">Los pies están asignados a {joinNames(feetPeople.map((p) => nameOf(p.worker_id)))}. Si los hará otra persona o se harán entre dos, cámbialo en «Editar servicios» antes de aprobar.</p>}

      {status === "pending" && !moved && (
        <button type="button" className="btn-primary ok" disabled={pending} onClick={() => saveAndNotify(() => approveAppointment(id), "confirmed")}>{client_phone ? "Aprobar y avisar por WhatsApp" : "Aprobar"}</button>
      )}

      {canComplete && !moved && appointment.day <= today && (dayClosed
        ? <p className="adm-muted">Este día ya está cerrado en nómina. Reábrelo para pasar la cita al Diario.</p>
        : (
          <div className="ag-complete">
            {status === "done" && <p className="adm-muted">El registro de esta cita se borró del Diario.</p>}
            <MethodSelect label="Método de pago" value={method} onChange={setMethod} />
            <label className="adm-check"><input type="checkbox" checked={isCredit} disabled={pending} onChange={(e) => setIsCredit(e.target.checked)} /> Queda pendiente de pago</label>
            <button type="button" className="btn-primary ok" disabled={pending} onClick={() => save(() => completeAppointment({ id, method, is_credit: isCredit }))}>{pending ? "Guardando…" : "Atendida, pasar al Diario"}</button>
          </div>
        ))}
      {status === "confirmed" && !moved && appointment.day <= today && <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => save(() => markNoShow(id))}>No asistió</button>}
      {status === "no_show" && <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => save(() => undoNoShow(id))}>Sí asistió, deshacer</button>}
      {status === "done" && appointment.visit_id && <Link href={`/admin/salon?dia=${appointment.day}`} className="btn-ghost ag-center">Ver en el Diario</Link>}

      {notice && !moved && <a href={notice} target="_blank" rel="noreferrer" className="btn-ghost ag-center">Escribir por WhatsApp</a>}

      {open && !moved && (dropping ? (
        <div className="ag-drop">
          <p>{status === "pending" ? "¿Rechazar esta solicitud?" : "¿Cancelar esta cita?"} La hora queda libre y no se puede deshacer.</p>
          <span className="adm-row-actions">
            <button type="button" className="btn-mini danger-solid" disabled={pending} onClick={() => (status === "pending" ? saveAndNotify(() => rejectAppointment(id), "rejected") : saveAndNotify(() => cancelAppointment(id), "cancelled"))}>{status === "pending" ? "Sí, rechazar" : "Sí, cancelar"}{client_phone && " y avisar"}</button>
            {client_phone && <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => save(() => (status === "pending" ? rejectAppointment(id) : cancelAppointment(id)))}>Sin avisar</button>}
            <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => setDropping(false)}>Volver</button>
          </span>
        </div>
      ) : <button type="button" className="btn-mini ghost danger" disabled={pending} onClick={() => setDropping(true)}>{status === "pending" ? "Rechazar" : "Cancelar cita"}</button>)}
    </div>
  );
}
