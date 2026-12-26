import { addDays, longDay } from "@/lib/salon/dates";
import { formatUsd, sum } from "@/lib/salon/money";
import { PUBLIC_SITE } from "./site";
import { formatClock, formatDuration } from "./time";
import type { Appointment } from "./types";

const VENEZUELA = "58";

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/^0(4\d{2}|2\d{2})\d{7}$/.test(digits)) return VENEZUELA + digits.slice(1);
  if (/^4\d{9}$/.test(digits)) return VENEZUELA + digits;
  const international = raw.trim().startsWith("+") || digits.startsWith(VENEZUELA);
  return international && /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

export const formatPhone = (phone: string) =>
  phone.startsWith(VENEZUELA) && phone.length === 12 ? `0${phone.slice(2, 5)} ${phone.slice(5, 8)} ${phone.slice(8)}` : `+${phone}`;

export const isOtherClient = (error: string | null) => error?.startsWith("Ese número ya es de") ?? false;

export const totalUsd = (items: { price_usd: number }[]) => sum(items.map((i) => i.price_usd));

export const firstName = (name: string) => name.trim().split(/\s+/)[0];

export function appointmentMessage(appointment: Appointment, workerName: string): string {
  const { client_name, day, starts, ends, items, status } = appointment;
  const when = `${longDay(day)}, ${formatClock(starts)}`;
  const hello = `Hola, ${firstName(client_name)}.`;
  if (status === "rejected") return `${hello} No podemos atenderte el ${when} en Peque Nails. ¿Te sirve otro día u otra hora?`;
  if (status === "cancelled") return `${hello} Tu cita del ${when} en Peque Nails quedó cancelada. Escríbenos si quieres otra fecha.`;
  if (status === "no_show") return `${hello} Te esperamos el ${when} en Peque Nails y no pudiste venir. ¿Quieres otra fecha?`;
  return [
    `${hello} Tu cita en *Peque Nails* está confirmada.`,
    "",
    `*${when.charAt(0).toUpperCase()}${when.slice(1)}*`,
    `Con ${workerName} · ${formatDuration(ends - starts)}`,
    "",
    ...items.map((i) => `${i.name}: ${formatUsd(i.price_usd)}`),
    `*Total: ${formatUsd(totalUsd(items))}*`,
    "",
    "Si necesitas cambiarla o cancelarla, responde a este mensaje.",
  ].join("\n");
}

export function reminderMessage({ client_name, day, starts, items }: Pick<Appointment, "client_name" | "day" | "starts"> & { items: { name: string }[] }, workerName: string, today: string): string {
  const near = day === today ? "hoy, " : day === addDays(today, 1) ? "mañana, " : "el ";
  return [
    `Hola, ${firstName(client_name)}. Te recordamos tu cita en *Peque Nails*:`,
    "",
    `*${near.charAt(0).toUpperCase()}${near.slice(1)}${longDay(day)}, ${formatClock(starts)}*`,
    `Con ${workerName}`,
    items.map((i) => i.name).join(" + "),
    "",
    "¿Nos confirmas que vienes? Si no puedes, avísanos por aquí.",
  ].join("\n");
}

export const comeBackMessage = (clientName: string) =>
  [`Hola, ${firstName(clientName)}. Hace tiempo que no te vemos en *Peque Nails*. ¿Te agendamos una cita?`, "", `Puedes elegir el día y la hora aquí: ${PUBLIC_SITE}/citas`].join("\n");

type BookedRequest = Pick<Appointment, "client_name" | "day" | "starts"> & { items: { name: string; price_usd: number }[] };

export const requestMessage = ({ client_name, day, starts, items }: BookedRequest, workerName: string) =>
  [
    `Hola, soy ${client_name.trim()}. Pedí una cita en *Peque Nails*:`,
    "",
    `*${longDay(day)}, ${formatClock(starts)}*`,
    `Con ${workerName}`,
    items.map((i) => i.name).join(" + "),
    `Total: ${formatUsd(totalUsd(items))}`,
    "",
    "¿Me la confirman?",
  ].join("\n");

export const whatsappLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
