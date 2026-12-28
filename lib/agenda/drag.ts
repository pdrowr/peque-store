import type { Line, Worker } from "@/lib/salon/types";
import { shiftsFor, startsOf, type Schedule } from "./slots";
import { formatClock } from "./time";
import type { BookedItem, GroupedAppointment, Service } from "./types";
import { sharesSlot } from "./visit";

export type Drop = { workerId: string; starts: number; ends: number; problem: string | null; unchanged: boolean };

export const canAttend = (worker: Worker, items: Pick<BookedItem, "service_id">[], services: Service[], lines: Line[]) =>
  worker.active && items.every((i) => services.find((s) => s.id === i.service_id)?.line_ids.some((l) => lines.find((line) => line.id === l)?.worker_id === worker.id));

type Query = {
  appointment: GroupedAppointment;
  partner: GroupedAppointment | GroupedAppointment[] | null;
  others: GroupedAppointment[];
  worker: Worker;
  wanted: number;
  workers: Worker[];
  services: Service[];
  lines: Line[];
  schedule: Schedule;
  feetWorkerId: string | null;
};

const crossing = (others: GroupedAppointment[], workerId: string, starts: number, ends: number) =>
  others.find((o) => o.worker_id === workerId && !o.shared && o.starts < ends && o.ends > starts);

export function planDrop({ appointment, partner, others, worker, wanted, workers, services, lines, schedule, feetWorkerId }: Query): Drop {
  const { day, worker_id, items } = appointment;
  const partners = [partner ?? []].flat();
  const sameWorker = worker.id === worker_id;
  const lengthOf = (part: GroupedAppointment, id: string) => schedule.minutesBy?.[id] ?? part.ends - part.starts;
  const offered = startsOf(shiftsFor(worker.id, day, schedule));
  const options = [...new Set([...offered, ...(sameWorker || offered.length === 0 ? [appointment.starts] : [])])];
  const starts = options.reduce((best, option) => (Math.abs(option - wanted) < Math.abs(best - wanted) ? option : best));
  const unchanged = sameWorker && starts === appointment.starts;
  const ends = unchanged ? appointment.ends : starts + lengthOf(appointment, worker.id);
  const at = formatClock(starts);
  const chosen = items.flatMap((i) => services.find((s) => s.id === i.service_id) ?? []).map((s) => ({ ...s, worker_ids: [] }));
  const shared = sameWorker ? Boolean(appointment.shared) : sharesSlot(chosen, worker.id, feetWorkerId);

  const partnerProblem = (part: GroupedAppointment): string | null => {
    const partnerName = workers.find((w) => w.id === part.worker_id)?.name ?? "La otra persona";
    if (!startsOf(shiftsFor(part.worker_id, day, schedule)).includes(starts)) return `${partnerName}, que atiende la otra parte, no tiene el bloque de las ${at}.`;
    const crossed = !part.shared && crossing(others, part.worker_id, starts, starts + lengthOf(part, part.worker_id));
    return crossed ? `A las ${at}, ${partnerName} se cruza con la cita de ${crossed.client_name} (${formatClock(crossed.starts)}).` : null;
  };
  const problem = (): string | null => {
    if (unchanged) return null;
    if (partners.some((p) => p.worker_id === worker.id)) return `${worker.name} ya atiende la otra parte de esta cita.`;
    if (!sameWorker && !canAttend(worker, items, services, lines)) return `${worker.name} no hace todos los servicios de esta cita.`;
    if (offered.length === 0) return `${worker.name} no atiende este día.`;
    const crossed = !shared && crossing(others, worker.id, starts, ends);
    if (crossed) return `A las ${at}, ${worker.name} se cruza con la cita de ${crossed.client_name} (${formatClock(crossed.starts)}).`;
    return starts === appointment.starts ? null : partners.map(partnerProblem).find(Boolean) ?? null;
  };
  return { workerId: worker.id, starts, ends, problem: problem(), unchanged };
}
