import { addDays } from "@/lib/salon/dates";
import type { AppointmentStatus, GroupedAppointment } from "./types";
import { formatPhone } from "./messages";
import { wholeVisit } from "./visit";

export type Client = {
  client_key: string;
  latest_group_id: string;
  client_name: string;
  client_phone: string | null;
  visits: number;
  no_shows: number;
  last_visit: string | null;
  next_visit: string | null;
  spent_usd: number;
  owed_usd: number;
  note: string | null;
};
export type ClientVisit = {
  group_id: string;
  client_name: string;
  day: string;
  starts: number | null;
  status: AppointmentStatus;
  worker_names: string | null;
  services: string | null;
  charged_usd: number;
  is_owed: boolean;
  from_diary: boolean;
};
export type ClientAlert = Pick<Client, "note" | "no_shows">;
export type KnownClient = Pick<Client, "client_key" | "client_name" | "client_phone" | "last_visit"> & Partial<Pick<Client, "next_visit">>;
export type PickedClient = { name: string; phone: string | null; isNew: boolean };
export type Twin = { client: KnownClient; sameFile: boolean; reason: string };
export type ClientFilter = "all" | "away" | "missed";

const DAYS_AWAY = 30;

export const isAway = ({ last_visit, next_visit }: Pick<Client, "last_visit" | "next_visit">, today: string) =>
  last_visit !== null && next_visit === null && last_visit < addDays(today, -DAYS_AWAY);

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function matchesSearch({ client_name, client_phone }: Pick<Client, "client_name" | "client_phone">, search: string): boolean {
  const wanted = plain(search.trim());
  const digits = search.replace(/\D/g, "").replace(/^0/, "");
  return plain(client_name).includes(wanted) || (digits.length > 0 && !/\p{L}/u.test(search) && (client_phone ?? "").includes(digits));
}

const spaced = (text: string) => text.trim().replace(/\s+/g, " ");

// The database keeps one file per phone, or per name when there is no phone, so a match on that key can never be a second client.
export function findTwin(clients: KnownClient[], name: string, phone: string | null): Twin | null {
  const samePhone = phone && clients.find((c) => c.client_phone === phone);
  if (samePhone) return { client: samePhone, sameFile: true, reason: `El ${formatPhone(phone)} ya es de ${samePhone.client_name}.` };
  const sameKey = !phone && clients.find((c) => !c.client_phone && spaced(c.client_name).toLowerCase() === spaced(name).toLowerCase());
  if (sameKey) return { client: sameKey, sameFile: true, reason: `Ya hay una clienta llamada ${sameKey.client_name}. Si es otra persona, agrega su apellido o su WhatsApp.` };
  const sameName = clients.find((c) => plain(spaced(c.client_name)) === plain(spaced(name)));
  return sameName ? { client: sameName, sameFile: false, reason: `Ya hay una clienta llamada ${sameName.client_name} (${sameName.client_phone ? formatPhone(sameName.client_phone) : "sin WhatsApp"}). ¿Es la misma?` } : null;
}

export function filterClients(clients: Client[], filter: ClientFilter, search: string, today: string): Client[] {
  const kept = clients.filter((c) => (filter === "all" || (filter === "away" ? isAway(c, today) : c.no_shows > 0)) && matchesSearch(c, search));
  return filter === "away" ? kept.sort((a, b) => a.last_visit!.localeCompare(b.last_visit!)) : kept;
}

export type Reminder = Pick<GroupedAppointment, "group_id" | "client_name" | "client_phone" | "day" | "starts" | "items"> & { worker_name: string; reminded: boolean };

export function remindersOf(appointments: GroupedAppointment[], nameOf: (workerId: string) => string): Reminder[] {
  const groups = new Map<string, GroupedAppointment[]>();
  for (const a of appointments) if (a.status === "confirmed") groups.set(a.group_id, [...(groups.get(a.group_id) ?? []), a]);
  return [...groups.values()].map((parts) => {
    const { appointment, workerName } = wholeVisit(parts, nameOf);
    const { group_id, client_name, client_phone, day, starts, items } = appointment;
    return { group_id, client_name, client_phone, day, starts, items, worker_name: workerName, reminded: parts.some((p) => Boolean(p.reminded_at)) };
  });
}
