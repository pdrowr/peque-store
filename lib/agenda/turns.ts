import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, today } from "@/lib/salon/dates";
import { getBusy, getConfig, getOffer, getSchedule } from "./data";
import { workersByStart } from "./slots";
import { earliestStart, weekdayOf } from "./time";
import type { OpenDay, PublicService } from "./types";
import { HANDS } from "./visit";

export const TURN_DAYS = 14;
export const MAX_TURN_DAYS = 7;
const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const handsWorkers = (services: Pick<PublicService, "category" | "is_addon" | "worker_ids">[]) =>
  [...new Set(services.filter((s) => !s.is_addon && s.category === HANDS).flatMap((s) => s.worker_ids))];

export function shortClock(minutes: number) {
  const hours = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  return `${hours % 12 || 12}${rest ? `:${String(rest).padStart(2, "0")}` : ""}${hours < 12 ? "am" : "pm"}`;
}

export const turnDay = (day: string) => `${WEEKDAYS[weekdayOf(day) - 1]} ${Number(day.slice(8))}/${Number(day.slice(5, 7))}`;

export function wrapTimes(times: string[], separator: string, fits: (line: string) => boolean): string[] {
  const greedy = times.reduce<string[]>((lines, time) => {
    const current = lines.at(-1);
    const longer = `${current}${separator}${time}`;
    return current !== undefined && fits(longer) ? [...lines.slice(0, -1), longer] : [...lines, time];
  }, []);
  const perLine = Math.ceil(times.length / greedy.length);
  const even = greedy.map((_, i) => times.slice(i * perLine, (i + 1) * perLine).join(separator));
  return even.every((line) => line && fits(line)) ? even : greedy;
}

const AUTO_GAP = 96;

type Rows = { content: number; available: number; count: number; gapScale: number; position: number };

export function placeRows({ content, available, count, gapScale, position }: Rows): { gap: number; top: number; gapLimited: boolean } {
  const spare = Math.max(0, available - content);
  const gaps = count - 1;
  const gap = gaps > 0 ? Math.min(AUTO_GAP * gapScale, spare / gaps) : 0;
  return { gap, top: (spare - gap * Math.max(0, gaps)) * position, gapLimited: gaps > 0 && gapScale > 1 && gap < AUTO_GAP * gapScale };
}

export async function getHandsTurns(supabase: SupabaseClient): Promise<OpenDay[]> {
  const first = today();
  const days = Array.from({ length: TURN_DAYS }, (_, i) => addDays(first, i));
  const [config, offer, schedule, busy] = await Promise.all([getConfig(supabase), getOffer(supabase), getSchedule(supabase, first), getBusy(supabase, first, days.at(-1)!)]);
  const workerIds = handsWorkers(offer.services);
  return days.map((day) => ({
    day,
    starts: [...workersByStart({ ...schedule, day, workerIds, busy, minutes: offer.minutes, earliest: earliestStart(day, config.lead_hours) }).keys()],
  }));
}
