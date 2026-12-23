"use client";

import { toClock, toMinutes } from "@/lib/agenda/time";
import type { Shift } from "@/lib/agenda/types";

export type DraftShift = { from: string; to: string };

const FIRST_SHIFT: DraftShift = { from: "09:00", to: "18:00" };
const LAST_MINUTE = 1439;

export const toDraft = (shifts: Shift[]): DraftShift[] => shifts.map(([start, end]) => ({ from: toClock(start), to: toClock(Math.min(end, LAST_MINUTE)) }));

export function fromDraft(draft: DraftShift[]): Shift[] | null {
  const shifts = draft.map((d) => [toMinutes(d.from), toMinutes(d.to)]);
  return shifts.every((s): s is Shift => s[0] != null && s[1] != null) ? shifts : null;
}

function nextShift(draft: DraftShift[]): DraftShift {
  const last = toMinutes(draft.at(-1)?.to ?? "");
  if (last == null) return FIRST_SHIFT;
  return { from: toClock(Math.min(last + 60, LAST_MINUTE - 60)), to: toClock(Math.min(last + 240, LAST_MINUTE)) };
}

type Props = { label: string; value: DraftShift[]; onChange: (value: DraftShift[]) => void };

export function ShiftFields({ label, value, onChange }: Props) {
  const update = (at: number, patch: Partial<DraftShift>) => onChange(value.map((s, i) => (i === at ? { ...s, ...patch } : s)));
  return (
    <div className="ag-shifts">
      {value.map((shift, i) => (
        <span key={i} className="ag-shift">
          <input className="adm-input" type="time" required aria-label={`${label}, turno ${i + 1}, desde`} value={shift.from} onChange={(e) => update(i, { from: e.target.value })} />
          <span>a</span>
          <input className="adm-input" type="time" required aria-label={`${label}, turno ${i + 1}, hasta`} value={shift.to} onChange={(e) => update(i, { to: e.target.value })} />
          <button type="button" className="ag-remove" aria-label={`Quitar turno ${i + 1} de ${label}`} onClick={() => onChange(value.filter((_, at) => at !== i))}>×</button>
        </span>
      ))}
      <button type="button" className="adm-link-btn" onClick={() => onChange([...value, nextShift(value)])}>{value.length === 0 ? "+ Agregar horario" : "+ Otro turno"}</button>
    </div>
  );
}
