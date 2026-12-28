"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { saveWorkerOrder } from "@/app/admin/(panel)/salon/actions";
import { useSave } from "@/components/admin/salon/useSave";
import type { ClientAlert } from "@/lib/agenda/clients";
import { planDrop } from "@/lib/agenda/drag";
import { totalUsd } from "@/lib/agenda/messages";
import { freeBlocks, lanesFor, shiftsFor, type Schedule } from "@/lib/agenda/slots";
import { formatClock } from "@/lib/agenda/time";
import { HOLDS_SLOT, type Exception, type GroupedAppointment, type Service, type Shift, type WorkerHours } from "@/lib/agenda/types";
import { joinNames, oncePerVisit } from "@/lib/agenda/visit";
import { longDay } from "@/lib/salon/dates";
import { formatUsd, sum } from "@/lib/salon/money";
import { moveTo } from "@/lib/salon/order";
import type { Line, Worker } from "@/lib/salon/types";
import { AppointmentPanel } from "./AppointmentPanel";
import { ConfirmMove } from "./ConfirmMove";
import { useDragAppointment, type Dragging } from "./useDragAppointment";

const PX_PER_MINUTE = 1.2;
const COLUMN_WIDTH = 132;
const HOUR = 60;
const DAY_END = 1440;
const STACKED = "(max-width: 980px)";

type Props = {
  day: string;
  today: string;
  initial: string | null;
  workers: Worker[];
  lines: Line[];
  services: Service[];
  appointments: GroupedAppointment[];
  clients: Record<string, ClientAlert>;
  requests: Omit<GroupedAppointment, "items">[];
  schedule: Schedule;
  blocks: number[];
  feetWorkerId: string | null;
  bookableFrom: number | null;
  dayClosed: boolean;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function gapsBetween(shifts: Shift[], from: number, to: number): Shift[] {
  const edges = [from, ...[...shifts].sort(([a], [b]) => a - b).flat(), to];
  return Array.from({ length: edges.length / 2 }, (_, i): Shift => [edges[i * 2], edges[i * 2 + 1]]).filter(([start, end]) => start < end);
}

export function AgendaBoard({ day, today, initial, workers, lines, services, appointments, clients, requests, schedule, blocks, feetWorkerId, bookableFrom, dayClosed }: Props) {
  const live = appointments.filter((a) => HOLDS_SLOT.includes(a.status));
  const visits = oncePerVisit(live);
  const dropped = oncePerVisit(appointments.filter((a) => !HOLDS_SLOT.includes(a.status)));
  const [selectedId, setSelectedId] = useState(initial ?? live.find((a) => a.status === "pending")?.id ?? live[0]?.id ?? null);
  const selected = appointments.find((a) => a.id === selectedId);
  const partnersOf = (a: GroupedAppointment) => appointments.filter((o) => o.group_id === a.group_id && o.id !== a.id);
  const during = (a: GroupedAppointment) => live.filter((o) => o.group_id !== a.group_id && o.starts < a.ends && o.ends > a.starts);
  const busyDuring = (a: GroupedAppointment) => during(a).filter((o) => !o.shared).map((o) => o.worker_id);
  const crossedWith = (a: GroupedAppointment) => [a, ...partnersOf(a)].flatMap((part) => (HOLDS_SLOT.includes(part.status) ? during(part).filter((o) => o.worker_id === part.worker_id) : []));
  const partnerName = (a: GroupedAppointment) => joinNames(partnersOf(a).map((p) => nameOf(p.worker_id)));
  const [ordering, setOrdering] = useState(false);
  const { error: orderError, pending: savingOrder, save: saveOrder } = useSave();
  const detail = useRef<HTMLElement>(null);
  const showDetail = () => {
    if (window.matchMedia(STACKED).matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: "smooth" }));
  };
  const select = (id: string) => {
    setSelectedId(id);
    showDetail();
  };
  const openedFromLink = initial !== null && selected?.id === initial;
  useEffect(() => { if (openedFromLink) showDetail(); }, [openedFromLink]);

  const columns = workers
    .map((worker) => ({ worker, shifts: worker.active ? shiftsFor(worker.id, day, schedule) : [], items: live.filter((a) => a.worker_id === worker.id) }))
    .filter((c) => c.shifts.length > 0 || c.items.length > 0)
    .map((c) => ({ ...c, ...lanesFor(c.items) }));
  const move = (id: string, neighbor: string) => saveOrder(() => saveWorkerOrder(moveTo(workers.map((w) => w.id), id, neighbor)));
  const edges = [...columns.flatMap((c) => c.shifts.flat()), ...live.flatMap((a) => [a.starts, a.ends])];
  const from = Math.floor(Math.min(...edges) / HOUR) * HOUR;
  const to = Math.min(DAY_END, Math.ceil(Math.max(...edges) / HOUR) * HOUR);
  const place = (start: number, end: number) => ({ top: (start - from) * PX_PER_MINUTE, height: (end - start) * PX_PER_MINUTE - 3 });
  const [drop, setDrop] = useState<Dragging | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? "—";
  const canDrag = (a: GroupedAppointment) => a.status === "pending" || a.status === "confirmed";
  const { board, dragging, begin, wasDragged } = useDragAppointment({
    toStart: (offset) => from + offset / PX_PER_MINUTE,
    plan: (id, workerId, wanted) => {
      const appointment = live.find((a) => a.id === id);
      const worker = workers.find((w) => w.id === workerId);
      if (!appointment || !worker) return null;
      return planDrop({ appointment, partner: partnersOf(appointment), others: live.filter((o) => o.group_id !== appointment.group_id), worker, wanted, workers, services, lines, schedule, feetWorkerId });
    },
    onDrop: (target) => {
      setRefused(target.problem);
      if (!target.unchanged && !target.problem) setDrop(target);
    },
  });
  const moving = drop && live.find((a) => a.id === drop.id);
  const waiting = visits.filter((a) => a.status === "pending").length;

  return (
    <>
      {requests.length > 0 && (
        <section className="ag-queue" aria-label="Solicitudes por aprobar">
          <h2>{plural(requests.length, "solicitud por aprobar", "solicitudes por aprobar")}</h2>
          {requests.map((r) => <Link key={r.id} href={`/admin/salon/agenda?dia=${r.day}&cita=${r.id}`} scroll={false} onClick={() => { if (r.day === day) select(r.id); }}><strong>{r.client_name}</strong> · {longDay(r.day)}, {formatClock(r.starts)}</Link>)}
        </section>
      )}
      <div className="adm-two ag-two">
        <section className="adm-panel" aria-label="Citas del día">
          {live.length > 0 && <p className="adm-muted ag-summary">{plural(visits.length, "cita", "citas")}{waiting > 0 && ` · ${waiting} por aprobar`} · {formatUsd(sum(live.map((a) => totalUsd(a.items))))} previstos</p>}
          {columns.length > 1 && (
            <div className="ag-order">
              <button type="button" className="adm-link-btn" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>{ordering ? "Listo" : "Cambiar orden"}</button>
              {orderError && <span className="fld-err">{orderError}</span>}
            </div>
          )}
          {columns.length === 0 ? <p className="adm-muted">Nadie atiende este día. Puedes cambiarlo en <Link href="/admin/salon/agenda/horarios">Horarios</Link>.</p> : (
            <div className="ag-scroll">
              <div ref={board} className={`ag-board ${dragging ? "dragging" : ""}`} style={{ gridTemplateColumns: `58px ${columns.map((c) => `minmax(${COLUMN_WIDTH * c.count}px, ${c.count}fr)`).join(" ")}` }}>
                <span className="ag-corner" />
                {columns.map((c, i) => (
                  <div key={c.worker.id} className="ag-col-head">
                    <strong>{c.worker.name}</strong> <small>{plural(c.items.length, "cita", "citas")}</small>
                    {ordering && (
                      <span className="ag-nudge">
                        <button type="button" className="btn-mini ghost" aria-label={`Mover a ${c.worker.name} a la izquierda`} disabled={savingOrder || i === 0} onClick={() => move(c.worker.id, columns[i - 1].worker.id)}>←</button>
                        <button type="button" className="btn-mini ghost" aria-label={`Mover a ${c.worker.name} a la derecha`} disabled={savingOrder || i === columns.length - 1} onClick={() => move(c.worker.id, columns[i + 1].worker.id)}>→</button>
                      </span>
                    )}
                  </div>
                ))}
                <div className="ag-hours" style={{ height: (to - from) * PX_PER_MINUTE }}>
                  {Array.from({ length: (to - from) / HOUR }, (_, i) => from + i * HOUR).map((h) => <span key={h} style={{ top: (h - from) * PX_PER_MINUTE }}>{formatClock(h)}</span>)}
                </div>
                {columns.map((c) => (
                  <div key={c.worker.id} className="ag-col" data-worker={c.worker.id} style={{ height: (to - from) * PX_PER_MINUTE }}>
                    {gapsBetween(c.shifts, from, to).map(([start, end]) => <span key={start} className="ag-off" style={place(start, end)} />)}
                    {freeBlocks(c.shifts, c.items).map(({ start, until }) => (bookableFrom !== null && start >= bookableFrom
                      ? <Link key={`b-${start}`} href={`/admin/salon/agenda/nueva?dia=${day}&con=${c.worker.id}&hora=${start}`} className="ag-free tap" style={place(start, until)} aria-label={`Agendar con ${c.worker.name} a las ${formatClock(start)}`}>{formatClock(start)}<span aria-hidden="true">+</span></Link>
                      : <span key={`b-${start}`} className="ag-free" style={{ top: (start - from) * PX_PER_MINUTE }}>{formatClock(start)}</span>))}
                    {c.items.map((a) => (
                      <button key={a.id} type="button" className={`ag-item ${a.status} ${a.group_id === selected?.group_id ? "on" : ""} ${canDrag(a) ? "movable" : ""} ${dragging?.id === a.id ? "lifted" : ""}`} aria-pressed={a.id === selectedId} style={{ ...place(a.starts, a.ends), ...(c.count > 1 && { left: `${(c.lanes.get(a.id)! * 100) / c.count}%`, right: "auto", width: `calc(${100 / c.count}% - 4px)` }) }} onPointerDown={canDrag(a) ? begin(a.id) : undefined} onClick={() => { if (!wasDragged()) { setRefused(null); select(a.id); } }}>
                        <strong>{a.client_name}</strong>
                        {partnerName(a) && <small>Junto con {partnerName(a)}</small>}
                        <small>{formatClock(a.starts)} a {formatClock(a.ends)}</small>
                        <span>{a.items.map((i) => i.name).join(" + ")}</span>
                      </button>
                    ))}
                    {dragging?.workerId === c.worker.id && (
                      <div className={`ag-target ${dragging.problem ? "bad" : ""}`} style={place(dragging.starts, dragging.ends)}>
                        <strong>{formatClock(dragging.starts)}</strong>
                        <small>{dragging.problem ?? (dragging.unchanged ? "Donde está ahora" : `Con ${c.worker.name}, hasta las ${formatClock(dragging.ends)}`)}</small>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {refused && <p className="form-error" role="alert">No se movió. {refused}</p>}
          {live.some(canDrag) && <p className="adm-muted ag-hint">Arrastra una cita para cambiarla de hora o de persona. En el teléfono, mantenla presionada primero.</p>}
          <div className="ag-legend"><span className="confirmed">Confirmada</span><span className="pending">Por aprobar</span><span className="done">Atendida</span><span className="free">Bloque libre{bookableFrom !== null && " (tócalo para agendar)"}</span><span className="off">No atiende</span></div>
          {dropped.length > 0 && <p className="adm-muted">Canceladas, rechazadas o que no asistieron: {dropped.map((a) => <button key={a.id} type="button" className="adm-link-btn" onClick={() => select(a.id)}>{a.client_name}, {formatClock(a.starts)}{a.status === "no_show" && " (no asistió)"}</button>)}</p>}
        </section>
        <aside ref={detail} className="adm-panel" aria-label="Cita seleccionada">
          {selected
            ? <AppointmentPanel key={`${selected.id}-${partnersOf(selected).map((p) => p.worker_id)}-${selected.status}-${selected.worker_id}-${selected.starts}`} appointment={selected} client={clients[selected.group_id] ?? null} partners={partnersOf(selected)} workers={workers} lines={lines} services={services} schedule={schedule} blocks={blocks} today={today} busyWorkers={busyDuring(selected)} feetWorkerId={feetWorkerId} crossed={crossedWith(selected)} dayClosed={dayClosed} />
            : <p className="adm-muted">{live.length === 0 ? "Todavía no hay citas para este día." : "Toca una cita para verla."}</p>}
        </aside>
      </div>
      {drop && moving && <ConfirmMove appointment={moving} drop={drop} partnerName={partnerName(moving)} nameOf={nameOf} onClose={() => { setSelectedId(drop.id); setDrop(null); }} />}
    </>
  );
}
