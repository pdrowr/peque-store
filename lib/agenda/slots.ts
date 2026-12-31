import { formatClock, weekdayOf } from "./time";
import type { AgendaConfig, Busy, Exception, MinutesBy, OpenDay, Shift, WorkerHours } from "./types";

const STEP = 30;

export type Schedule = { hours: WorkerHours[]; exceptions: Exception[]; minutesBy?: MinutesBy };

export function shiftsFor(workerId: string, day: string, { hours, exceptions, minutesBy }: Schedule): Shift[] {
  const minutes = minutesBy?.[workerId];
  const own = (shifts: Shift[]): Shift[] => (minutes ? shifts.map(([start]) => [start, start + minutes]) : shifts);
  const today = exceptions.filter((e) => e.day === day);
  const exception = today.find((e) => e.worker_id === workerId) ?? today.find((e) => e.worker_id === null);
  if (exception) return own(exception.shifts);
  const weekday = weekdayOf(day);
  return own(hours.find((h) => h.worker_id === workerId && h.weekday === weekday)?.shifts ?? []);
}

export function freeStarts(shifts: Shift[], busy: Pick<Busy, "starts" | "ends">[], minutes: number, earliest: number): number[] {
  if (minutes <= 0) return [];
  return shifts.flatMap(([open, close]) => {
    const starts: number[] = [];
    for (let start = open; start + minutes <= close; start += STEP) {
      if (start >= earliest && !busy.some((b) => start < b.ends && start + minutes > b.starts)) starts.push(start);
    }
    return starts;
  });
}

type DayQuery = Schedule & { day: string; workerIds: string[]; busy: Busy[]; minutes: number; earliest: number };

export function workersByStart({ day, workerIds, busy, minutes, earliest, ...schedule }: DayQuery): Map<number, string[]> {
  const byStart = new Map<number, string[]>();
  for (const id of workerIds) {
    const taken = busy.filter((b) => b.worker_id === id && b.day === day);
    for (const start of freeStarts(shiftsFor(id, day, schedule), taken, schedule.minutesBy?.[id] ?? minutes, earliest)) {
      byStart.set(start, [...(byStart.get(start) ?? []), id]);
    }
  }
  return new Map([...byStart].sort(([a], [b]) => a - b));
}

export function freeBlocks(shifts: Shift[], items: Pick<Busy, "starts" | "ends">[]): { start: number; until: number }[] {
  const free = shifts.filter(([start, end]) => !items.some((a) => a.starts < end && a.ends > start)).sort(([a], [b]) => a - b);
  return free.map(([start, end], i) => ({ start, until: Math.min(end, free[i + 1]?.[0] ?? end) }));
}

export function nearestOpenDay(days: OpenDay[], wanted: string | null): string | null {
  const open = days.filter((d) => d.starts.length > 0);
  return (open.find((d) => wanted === null || d.day >= wanted) ?? open.at(-1))?.day ?? null;
}

export const fromFirstOpen = (days: OpenDay[]): OpenDay[] => days.slice(Math.max(0, days.findIndex((d) => d.starts.length > 0)));

export function lanesFor(items: { id: string; starts: number; ends: number }[]): { lanes: Map<string, number>; count: number } {
  const lanes = new Map<string, number>();
  const ends: number[] = [];
  for (const item of [...items].sort((a, b) => a.starts - b.starts)) {
    const free = ends.findIndex((end) => end <= item.starts);
    const lane = free === -1 ? ends.length : free;
    ends[lane] = item.ends;
    lanes.set(item.id, lane);
  }
  return { lanes, count: Math.max(1, ends.length) };
}

export function leastBusy(workerIds: string[], day: string, busy: Busy[]): string | undefined {
  const load = (id: string) => busy.filter((b) => b.worker_id === id && b.day === day).reduce((total, b) => total + b.ends - b.starts, 0);
  return [...workerIds].sort((a, b) => load(a) - load(b))[0];
}

export function shiftsError(shifts: Shift[]): string | null {
  if (shifts.some(([start, end]) => start >= end)) return "Cada turno debe terminar después de empezar.";
  const sorted = [...shifts].sort(([a], [b]) => a - b);
  if (sorted.some(([start], i) => i > 0 && start < sorted[i - 1][1])) return "Hay turnos que se cruzan el mismo día.";
  return null;
}

export const blockShifts = (stored: number[], { blocks, visit_minutes }: Pick<AgendaConfig, "blocks" | "visit_minutes">): Shift[] =>
  blocks.filter((b) => stored.includes(b)).map((b) => [b, b + visit_minutes]);

export const startsOf = (shifts: Shift[]) => shifts.map(([start]) => start);

export const blocksLabel = (starts: number[]) => (starts.length === 0 ? "No atiende" : starts.map(formatClock).join(", "));
