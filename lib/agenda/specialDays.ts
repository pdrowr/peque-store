import { addDays, daysBetween } from "@/lib/salon/dates";
import { startsOf } from "./slots";
import { weekdayOf } from "./time";
import type { Exception } from "./types";

export const MAX_SPECIAL_DAYS = 92;

export type SpecialPeriod = { ids: string[]; from: string; to: string; worker_id: string | null; starts: number[] };

export const daysFrom = (from: string, to: string) => Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));

// Opening hours for a whole range must not open the weekly day off that falls inside it.
export function specialDays(from: string, to: string, blocks: number[], workdays: number[]): string[] {
  const days = daysFrom(from, to);
  return blocks.length === 0 || from === to ? days : days.filter((day) => workdays.includes(weekdayOf(day)));
}

export function groupSpecialDays(exceptions: Exception[]): SpecialPeriod[] {
  const periods: SpecialPeriod[] = [];
  for (const { id, day, worker_id, shifts } of [...exceptions].sort((a, b) => a.day.localeCompare(b.day))) {
    const starts = startsOf(shifts);
    const open = periods.find((p) => p.worker_id === worker_id && addDays(p.to, 1) === day && p.starts.join() === starts.join());
    if (open) { open.to = day; open.ids.push(id); } else periods.push({ ids: [id], from: day, to: day, worker_id, starts });
  }
  return periods;
}
