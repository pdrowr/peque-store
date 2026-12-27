import type { Visit } from "./types";

export type VisitClient = { name: string; phone: string | null; fileId: string };

const SEPARATOR = " · ";
const MAX_DESCRIPTION = 160;
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function clientOf(visit: Visit): VisitClient | null {
  const booked = visit.agenda_appointments?.[0];
  if (booked) return { name: booked.client_name, phone: booked.client_phone, fileId: booked.group_id };
  return visit.client_name ? { name: visit.client_name, phone: visit.client_phone ?? null, fileId: visit.id } : null;
}

export const isFromAgenda = (visit: Visit) => (visit.agenda_appointments?.length ?? 0) > 0;

export function serviceText(description: string, clientName: string): string {
  const text = description.trim();
  const cut = text.indexOf(SEPARATOR);
  if (cut >= 0) return text.slice(cut + SEPARATOR.length).trim();
  const words = text.split(/\s+/);
  const name = clientName.trim().split(/\s+/);
  const shared = name.findIndex((word, i) => plain(word) !== plain(words[i] ?? ""));
  return words.slice(shared === -1 ? name.length : shared).join(" ");
}

export const describeVisit = (clientName: string, service: string, lineLabels: string[]) =>
  [clientName.trim(), service.trim() || [...new Set(lineLabels)].join(" + ")].filter(Boolean).join(SEPARATOR).slice(0, MAX_DESCRIPTION);
