import { addDays, longDay } from "@/lib/salon/dates";
import { cents, formatUsd, formatVes, sum } from "@/lib/salon/money";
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

export const isOtherClient = (error: string | null) => error?.endsWith("¿Es la misma clienta?") ?? false;

export const totalUsd = (items: { price_usd: number }[]) => sum(items.map((i) => i.price_usd));

export const firstName = (name: string) => name.trim().split(/\s+/)[0];

export function appointmentMessage(appointment: Appointment, workerName: string): string {
  const { client_name, day, starts, ends, items, status } = appointment;
  const when = `${longDay(day)}, ${formatClock(starts)}`;
  const hello = `Hola, ${firstName(client_name)}.`;
  if (status === "rejected") return `${hello} ¡Gracias por elegirnos! 💖 No podemos atenderte el ${when}, pero nos encantaría verte pronto en *Peque Nails*. ¿Te sirve otro día u otra hora?`;
  if (status === "cancelled") return `${hello} Te contamos que tu cita del ${when} en *Peque Nails* quedó cancelada. Cuando quieras otra fecha, escríbenos y con gusto te buscamos un espacio. 💖`;
  if (status === "no_show") return `${hello} Te extrañamos el ${when} en *Peque Nails*. Vimos que no pudiste venir y esperamos que todo esté bien. 💖 ¿Te buscamos otra fecha?`;
  return [
    `${hello} ¡Gracias por elegirnos! Tu cita en *Peque Nails* está confirmada. 💅`,
    "",
    `*${when.charAt(0).toUpperCase()}${when.slice(1)}*`,
    `Con ${workerName} · ${formatDuration(ends - starts)}`,
    "",
    ...items.map((i) => `${i.name}: ${formatUsd(i.price_usd)}`),
    `*Total: ${formatUsd(totalUsd(items))}*`,
    "",
    "Si necesitas cambiarla o cancelarla, escríbenos por aquí con confianza. ¡Te esperamos! 💖",
  ].join("\n");
}

export function reminderMessage({ client_name, day, starts, items }: Pick<Appointment, "client_name" | "day" | "starts"> & { items: { name: string }[] }, workerName: string, today: string): string {
  const near = day === today ? "hoy, " : day === addDays(today, 1) ? "mañana, " : "el ";
  return [
    `Hola, ${firstName(client_name)}. ¡Ya falta poquito para consentirte! 💅 Te recordamos tu cita en *Peque Nails*:`,
    "",
    `*${near.charAt(0).toUpperCase()}${near.slice(1)}${longDay(day)}, ${formatClock(starts)}*`,
    `Con ${workerName}`,
    items.map((i) => i.name).join(" + "),
    "",
    "¿Nos confirmas que vienes? Si se te complica, avísanos por aquí y te buscamos otro momento. ¡Te esperamos! 💖",
  ].join("\n");
}

export const comeBackMessage = (clientName: string) =>
  [`Hola, ${firstName(clientName)}. ¡Te extrañamos en *Peque Nails*! 💖 Hace tiempo que no te vemos y nos encantaría volver a consentirte. ¿Te agendamos una cita?`, "", `Elige el día y la hora que más te gusten aquí: ${PUBLIC_SITE}/citas`].join("\n");

type BookedRequest = Pick<Appointment, "client_name" | "day" | "starts"> & { items: { name: string; price_usd: number }[] };

export const requestMessage = ({ client_name, day, starts, items }: BookedRequest, workerName: string) =>
  [
    `Hola, soy ${client_name.trim()}. 💅 Acabo de pedir una cita en *Peque Nails*:`,
    "",
    `*${longDay(day)}, ${formatClock(starts)}*`,
    `Con ${workerName}`,
    items.map((i) => i.name).join(" + "),
    `Total: ${formatUsd(totalUsd(items))}`,
    "",
    "¿Me la confirman, por favor? ¡Gracias! 💖",
  ].join("\n");

type Debt = { clientName: string; day: string; services: string[]; usd: number; rate: number | null };

export const debtMessage = ({ clientName, day, services, usd, rate }: Debt) =>
  [
    `Hola, ${firstName(clientName)}. ¡Gracias por visitarnos en *Peque Nails*! 💖`,
    "",
    `Te recordamos con cariño que quedó pendiente el pago de tu visita del ${longDay(day).toLowerCase()}${services.length > 0 ? ` (${services.join(" + ")})` : ""}:`,
    "",
    `*Total: ${rate ? formatVes(cents(usd * rate)) : formatUsd(usd)}*`,
    "",
    "Cuando hagas el pago, envíanos el comprobante por aquí. Si ya lo hiciste, avísanos y lo revisamos. ¡Gracias! 💅",
  ].join("\n");

// Without a phone, WhatsApp asks which contact should get the message. The shorter wa.me turns every emoji into "�" when it redirects.
export const whatsappLink = (phone: string | null, text: string) => `https://api.whatsapp.com/send?${phone ? `phone=${phone}&` : ""}text=${encodeURIComponent(text)}`;
