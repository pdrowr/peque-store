"use client";

import Link from "next/link";
import { setReminded } from "@/app/admin/(panel)/salon/agenda/actions";
import { useSave } from "@/components/admin/salon/useSave";
import type { Reminder } from "@/lib/agenda/clients";
import { reminderMessage, whatsappLink } from "@/lib/agenda/messages";
import { formatClock } from "@/lib/agenda/time";
import { PhoneForm } from "./PhoneForm";

function ReminderRow({ reminder, today }: { reminder: Reminder; today: string }) {
  const { error, pending, save } = useSave();
  const { group_id, client_name, client_phone, starts, items, worker_name, reminded } = reminder;
  return (
    <li>
      <span className="sal-item">
        <Link className="adm-strong" href={`/admin/salon/agenda/clientas/${group_id}`}>{client_name}</Link>
        <small className="adm-muted">{formatClock(starts)} · Con {worker_name}</small>
        <small className="adm-muted">{items.map((i) => i.name).join(" + ")}</small>
        {reminded && <small><strong>Ya le escribiste</strong> <button type="button" className="adm-link-btn" disabled={pending} onClick={() => save(() => setReminded({ group_id, sent: false }))}>Deshacer</button></small>}
        {error && <small className="fld-err" role="alert">{error}</small>}
      </span>
      {client_phone
        ? <a className={`btn-mini ${reminded ? "ghost" : "wa"}`} href={whatsappLink(client_phone, reminderMessage(reminder, worker_name, today))} target="_blank" rel="noreferrer" onClick={() => { if (!reminded) save(() => setReminded({ group_id, sent: true })); }}>{reminded ? "Escribir de nuevo" : "Recordar por WhatsApp"}</a>
        : <PhoneForm groupId={group_id} phone={null} />}
    </li>
  );
}

export function Reminders({ reminders, today }: { reminders: Reminder[]; today: string }) {
  return <ul className="adm-list cl-list ag-reminders">{reminders.map((r) => <ReminderRow key={r.group_id} reminder={r} today={today} />)}</ul>;
}
