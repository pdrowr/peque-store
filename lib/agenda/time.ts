import { daysBetween, today, weekStart } from "@/lib/salon/dates";

const DAY_MINUTES = 1440;

const clockParts = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Caracas", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const minutesNow = (now = new Date()) => toMinutes(clockParts.format(now))!;

export const weekdayOf = (day: string) => daysBetween(weekStart(day), day) + 1;

export function toMinutes(clock: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(clock);
  if (!match) return null;
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

export const toClock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function formatClock(minutes: number) {
  const hours = Math.floor(minutes / 60) % 24;
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
}

export function formatDuration(minutes: number) {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours ? `${hours} h` : "", rest ? `${rest} min` : ""].filter(Boolean).join(" ") || "0 min";
}

export const earliestStart = (day: string, leadHours: number, now = new Date()) =>
  minutesNow(now) + leadHours * 60 - daysBetween(today(now), day) * DAY_MINUTES;

export const formatDurationRange = ([shortest, longest]: [number, number]) =>
  shortest === longest ? formatDuration(shortest) : `${formatDuration(shortest)} a ${formatDuration(longest)}`;

export const durationOptions = (current: number | null) =>
  [...new Set([30, 45, 60, 75, 90, 105, 120, 150, 180, ...(current ? [current] : [])])].sort((a, b) => a - b);
