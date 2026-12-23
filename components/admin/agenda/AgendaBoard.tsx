"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { totalUsd } from "@/lib/agenda/messages";
import { shiftsFor } from "@/lib/agenda/slots";
import { formatClock } from "@/lib/agenda/time";
import { HOLDS_SLOT, type Appointment, type Exception, type Service, type Shift, type WorkerHours } from "@/lib/agenda/types";
import { longDay } from "@/lib/salon/dates";
import { formatUsd, sum } from "@/lib/salon/money";
import type { Line, Worker } from "@/lib/salon/types";
import { AppointmentPanel } from "./AppointmentPanel";

const PX_PER_MINUTE = 1.2;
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
  appointments: Appointment[];
  requests: Omit<Appointment, "items">[];
  schedule: { hours: WorkerHours[]; exceptions: Exception[] };
  weekClosed: boolean;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function gapsBetween(shifts: Shift[], from: number, to: number): Shift[] {
  const edges = [from, ...[...shifts].sort(([a], [b]) => a - b).flat(), to];
  return Array.from({ length: edges.length / 2 }, (_, i): Shift => [edges[i * 2], edges[i * 2 + 1]]).filter(([start, end]) => start < end);
}

export function AgendaBoard({ day, today, initial, workers, lines, services, appointments, requests, schedule, weekClosed }: Props) {
  const live = appointments.filter((a) => HOLDS_SLOT.includes(a.status));
  const dropped = appointments.filter((a) => !HOLDS_SLOT.includes(a.status));
  const [selectedId, setSelectedId] = useState(initial ?? live.find((a) => a.status === "pending")?.id ?? live[0]?.id ?? null);
  const selected = appointments.find((a) => a.id === selectedId);
  const detail = useRef<HTMLElement>(null);
  const select = (id: string) => {
    setSelectedId(id);
    if (window.matchMedia(STACKED).matches) requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: "smooth" }));
  };

  const columns = workers
    .map((worker) => ({ worker, shifts: worker.active ? shiftsFor(worker.id, day, schedule) : [], items: live.filter((a) => a.worker_id === worker.id) }))
    .filter((c) => c.shifts.length > 0 || c.items.length > 0);
  const edges = [...columns.flatMap((c) => c.shifts.flat()), ...live.flatMap((a) => [a.starts, a.ends])];
  const from = Math.floor(Math.min(...edges) / HOUR) * HOUR;
  const to = Math.min(DAY_END, Math.ceil(Math.max(...edges) / HOUR) * HOUR);
  const place = (start: number, end: number) => ({ top: (start - from) * PX_PER_MINUTE, height: (end - start) * PX_PER_MINUTE - 3 });
  const waiting = live.filter((a) => a.status === "pending").length;

  return (
    <>
      {requests.length > 0 && (
        <section className="ag-queue" aria-label="Solicitudes por aprobar">
          <h2>{plural(requests.length, "solicitud por aprobar", "solicitudes por aprobar")}</h2>
          {requests.map((r) => <Link key={r.id} href={`/admin/salon/agenda?dia=${r.day}&cita=${r.id}`} scroll={false}><strong>{r.client_name}</strong> · {longDay(r.day)}, {formatClock(r.starts)}</Link>)}
        </section>
      )}
      <div className="adm-two ag-two">
        <section className="adm-panel" aria-label="Citas del día">
          {live.length > 0 && <p className="adm-muted ag-summary">{plural(live.length, "cita", "citas")}{waiting > 0 && ` · ${waiting} por aprobar`} · {formatUsd(sum(live.map((a) => totalUsd(a.items))))} previstos</p>}
          {columns.length === 0 ? <p className="adm-muted">Nadie atiende este día. Puedes cambiarlo en <Link href="/admin/salon/agenda/horarios">Horarios</Link>.</p> : (
            <div className="ag-scroll">
              <div className="ag-board" style={{ gridTemplateColumns: `58px repeat(${columns.length}, minmax(132px, 1fr))` }}>
                <span className="ag-corner" />
                {columns.map((c) => <div key={c.worker.id} className="ag-col-head"><strong>{c.worker.name}</strong> <small>{plural(c.items.length, "cita", "citas")}</small></div>)}
                <div className="ag-hours" style={{ height: (to - from) * PX_PER_MINUTE }}>
                  {Array.from({ length: (to - from) / HOUR }, (_, i) => from + i * HOUR).map((h) => <span key={h} style={{ top: (h - from) * PX_PER_MINUTE }}>{formatClock(h)}</span>)}
                </div>
                {columns.map((c) => (
                  <div key={c.worker.id} className="ag-col" style={{ height: (to - from) * PX_PER_MINUTE, backgroundSize: `100% ${HOUR * PX_PER_MINUTE}px` }}>
                    {gapsBetween(c.shifts, from, to).map(([start, end]) => <span key={start} className="ag-off" style={place(start, end)} />)}
                    {c.items.map((a) => (
                      <button key={a.id} type="button" className={`ag-item ${a.status} ${a.id === selectedId ? "on" : ""}`} aria-pressed={a.id === selectedId} style={place(a.starts, a.ends)} onClick={() => select(a.id)}>
                        <strong>{a.client_name}</strong>
                        <small>{formatClock(a.starts)} a {formatClock(a.ends)}</small>
                        <span>{a.items.map((i) => i.name).join(" + ")}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="ag-legend"><span className="confirmed">Confirmada</span><span className="pending">Por aprobar</span><span className="done">Atendida</span><span className="off">No atiende</span></div>
          {dropped.length > 0 && <p className="adm-muted">Canceladas o rechazadas: {dropped.map((a) => <button key={a.id} type="button" className="adm-link-btn" onClick={() => select(a.id)}>{a.client_name}, {formatClock(a.starts)}</button>)}</p>}
        </section>
        <aside ref={detail} className="adm-panel" aria-label="Cita seleccionada">
          {selected
            ? <AppointmentPanel key={`${selected.id}-${selected.status}-${selected.worker_id}-${selected.starts}`} appointment={selected} workers={workers} lines={lines} services={services} schedule={schedule} today={today} weekClosed={weekClosed} />
            : <p className="adm-muted">{live.length === 0 ? "Todavía no hay citas para este día." : "Toca una cita para verla."}</p>}
        </aside>
      </div>
    </>
  );
}
