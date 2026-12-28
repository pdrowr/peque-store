import { sum } from "@/lib/salon/money";
import type { GroupedAppointment, MinutesBy, PublicService } from "./types";

export const FEET = "Pies";
export const HANDS = "Manos";

type Choice = Pick<PublicService, "category" | "is_addon" | "worker_ids">;

export function splitVisit<T extends Choice>(chosen: T[], workerId: string | null): T[][] {
  const mains = chosen.filter((s) => !s.is_addon);
  const categories = [...new Set(mains.map((s) => s.category))];
  if (categories.length < 2) return chosen.length > 0 ? [chosen] : [];
  const own = workerId && categories.find((c) => mains.every((s) => s.category !== c || s.worker_ids.includes(workerId)));
  const ordered = own ? [own, ...categories.filter((c) => c !== own)] : categories;
  return ordered.map((c, i) => chosen.filter((s) => s.category === c || (i === 0 && !categories.includes(s.category))));
}

export function peopleFor(parts: Choice[][], workerId: string | null, secondWorkerId: string | null = null): string[][] {
  return parts.map((services, i) => {
    const wanted = i === 0 ? workerId : secondWorkerId;
    const able = services[0].worker_ids.filter((id) => services.every((s) => s.worker_ids.includes(id)));
    return able.filter((id) => (wanted ? id === wanted : i === 0 || id !== workerId));
  });
}

export function pickPeople(options: string[][], prefer: (ids: string[]) => string | undefined = ([first]) => first): string[] | null {
  if (options.length === 0 || options.length > 2) return null;
  const [first, second] = options;
  const one = prefer(first);
  if (!one) return null;
  if (!second) return [one];
  const other = prefer(second.filter((id) => id !== one));
  if (other) return [one, other];
  const only = prefer(second);
  const replacement = prefer(first.filter((id) => id !== only));
  return only && replacement ? [replacement, only] : null;
}

export const isFeet = (part: Choice[]) => part.some((s) => !s.is_addon && s.category === FEET);

export const sharesSlot = (part: Choice[], workerId: string, feetWorkerId: string | null) =>
  workerId === feetWorkerId && isFeet(part) && part.every((s) => s.is_addon || s.category === FEET);

export function planVisit<T extends Choice>(chosen: T[], workerId: string | null, feetWorkerId: string | null): { parts: T[][]; people: string[][] } {
  const mains = chosen.filter((s) => !s.is_addon);
  const feet = mains.filter((s) => s.category === FEET);
  const assigned = feet.length > 0 && feet.every((s) => feetWorkerId && s.worker_ids.includes(feetWorkerId)) ? feetWorkerId : null;
  const lead = assigned && feet.length === mains.length ? assigned : workerId;
  const parts = splitVisit([...chosen].sort((a, b) => Number(a.category === FEET) - Number(b.category === FEET)), lead);
  const second = parts.length > 1 && isFeet(parts[1]) && assigned !== workerId ? assigned : null;
  return { parts, people: peopleFor(parts, lead, second) };
}

export function durationRange(people: string[][], minutesBy: MinutesBy): [shortest: number, longest: number] {
  const each = people.map((ids) => ids.map((id) => minutesBy[id]));
  return [Math.max(...each.map((all) => Math.min(...all))), Math.max(...each.map((all) => Math.max(...all)))];
}

export const isPossible = (chosen: Choice[], workerId: string | null, feetWorkerId: string | null = null) => pickPeople(planVisit(chosen, workerId, feetWorkerId).people) !== null;

export function keepPossible<T extends Choice>(chosen: T[], workerId: string | null, feetWorkerId: string | null = null): T[] {
  const mainsFirst = [...chosen].sort((a, b) => Number(a.is_addon) - Number(b.is_addon));
  return mainsFirst.reduce<T[]>((kept, s) => (isPossible([...kept, s], workerId, feetWorkerId) ? [...kept, s] : kept), []);
}

export const oncePerVisit = <T extends { group_id: string }>(rows: T[]): T[] => rows.filter((row, i) => rows.findIndex((r) => r.group_id === row.group_id) === i);

export const joinNames = (names: string[]) => (names.length > 2 ? [names.slice(0, -1).join(", "), names.at(-1)] : names).join(" y ");

export function wholeVisit(parts: GroupedAppointment[], nameOf: (workerId: string) => string): { appointment: GroupedAppointment; workerName: string } {
  const shares = parts.flatMap((p) => p.items.map((item) => ({ item, service: item.is_split ? item.service_id ?? item.name : `${p.id}-${item.id}`, workerName: nameOf(p.worker_id) })));
  const items = [...new Set(shares.map((s) => s.service))].map((service) => {
    const own = shares.filter((s) => s.service === service);
    const { item } = own[0];
    return { ...item, name: parts.length > 1 ? `${item.name} (${joinNames(own.map((s) => s.workerName))})` : item.name, price_usd: sum(own.map((s) => s.item.price_usd)) };
  });
  return { appointment: { ...parts[0], ends: Math.max(...parts.map((p) => p.ends)), items }, workerName: joinNames(parts.map((p) => nameOf(p.worker_id))) };
}
