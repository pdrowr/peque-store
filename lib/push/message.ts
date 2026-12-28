import type { Reminder } from "@/lib/agenda/clients";
import { formatClock } from "@/lib/agenda/time";
import { joinNames } from "@/lib/agenda/visit";
import { longDay } from "@/lib/salon/dates";

export type PushMessage = { title: string; body: string; url: string; tag: string };

type Request = { id: string; name: string; day: string; starts: number; workerNames: string[] };

export const requestNotice = ({ id, name, day, starts, workerNames }: Request): PushMessage => ({
  title: "Nueva solicitud de cita 💅",
  body: `${name} · ${longDay(day).toLowerCase()}, ${formatClock(starts)} con ${joinNames(workerNames)}`,
  url: `/admin/salon/agenda?dia=${day}&cita=${id}`,
  tag: id,
});

const LISTED = 4;

export function remindersNotice(day: string, reminders: Pick<Reminder, "client_name" | "client_phone" | "starts" | "reminded">[]): PushMessage | null {
  const pending = reminders.filter((r) => !r.reminded);
  if (pending.length === 0) return null;
  const listed = pending.slice(0, LISTED).map((r) => `${r.client_name.trim()} ${formatClock(r.starts)}`).join(" · ");
  const rest = pending.length - LISTED;
  const noPhone = pending.filter((r) => !r.client_phone).length;
  return {
    title: `Mañana: ${pending.length === 1 ? "1 cita" : `${pending.length} citas`} por recordar 💅`,
    body: [`${listed}${rest > 0 ? ` y ${rest} más` : ""}`, ...(noPhone > 0 ? [`${noPhone === 1 ? "1 no tiene" : `${noPhone} no tienen`} WhatsApp anotado.`] : [])].join("\n"),
    url: `/admin/salon/agenda/recordatorios?dia=${day}`,
    tag: `recordatorios-${day}`,
  };
}

export const TEST_NOTICE: PushMessage = {
  title: "Notificaciones activadas 💅",
  body: "Así te avisaremos cuando una clienta pida una cita.",
  url: "/admin/salon/agenda",
  tag: "prueba",
};
