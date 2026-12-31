"use client";

import { useState } from "react";
import { fromFirstOpen } from "@/lib/agenda/slots";
import { formatClock } from "@/lib/agenda/time";
import type { OpenDay } from "@/lib/agenda/types";
import { dayMonth, longDay, shortDay } from "@/lib/salon/dates";

const PAGE = 7;

type Props = { days: OpenDay[]; day: string | null; starts: number | null; noon: number; onDay: (day: string) => void; onStart: (start: number) => void };

export function SlotPicker({ days: allDays, day, starts, noon, onDay, onStart }: Props) {
  const days = fromFirstOpen(allDays);
  const [page, setPage] = useState(() => Math.max(0, Math.floor(days.findIndex((d) => d.day === day) / PAGE)));
  const shown = days.slice(page * PAGE, (page + 1) * PAGE);
  const slots = days.find((d) => d.day === day)?.starts ?? [];
  const groups = [
    { name: "Mañana", items: slots.filter((s) => s < noon) },
    { name: "Tarde", items: slots.filter((s) => s >= noon) },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      <div className="bk-pager">
        <button type="button" className="btn-mini ghost" aria-label="Días anteriores" disabled={page === 0} onClick={() => setPage(page - 1)}>←</button>
        <strong>{dayMonth(shown[0].day)} – {dayMonth(shown.at(-1)!.day)}</strong>
        <button type="button" className="btn-mini ghost" aria-label="Días siguientes" disabled={(page + 1) * PAGE >= days.length} onClick={() => setPage(page + 1)}>→</button>
      </div>
      <div className="bk-days">
        {shown.map((d) => {
          const [weekday, number] = shortDay(d.day).split(/[\s,]+/);
          return (
            <button key={d.day} type="button" className={d.day === day ? "on" : ""} aria-pressed={d.day === day} aria-label={`${longDay(d.day)}${d.starts.length === 0 ? ", sin horas" : ""}`} disabled={d.starts.length === 0} onClick={() => onDay(d.day)}>
              <small>{weekday}</small><strong>{number}</strong>
            </button>
          );
        })}
      </div>
      {groups.map((g) => (
        <section key={g.name} className="bk-group">
          <h2>{g.name}</h2>
          <div className="bk-slots">{g.items.map((s) => <button key={s} type="button" className={s === starts ? "on" : ""} aria-pressed={s === starts} onClick={() => onStart(s)}>{formatClock(s)}</button>)}</div>
        </section>
      ))}
      {groups.length === 0 && <p className="bk-empty">No quedan horas libres para esta cita. Prueba otra semana o elige «Cualquiera».</p>}
    </>
  );
}
