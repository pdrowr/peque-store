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

export const TEST_NOTICE: PushMessage = {
  title: "Notificaciones activadas 💅",
  body: "Así te avisaremos cuando una clienta pida una cita.",
  url: "/admin/salon/agenda",
  tag: "prueba",
};
