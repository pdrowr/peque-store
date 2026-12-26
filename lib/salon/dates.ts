const TIME_ZONE = "America/Caracas";
const DAY_MS = 86_400_000;

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

export const isDay = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toDate(value).getTime()) && toDate(value).toISOString().startsWith(value);

export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);

export const addDays = (day: string, n: number) => new Date(toDate(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);

export const weekStart = (day: string) => addDays(day, -((toDate(day).getUTCDay() + 6) % 7));

export const monthOf = (day: string) => day.slice(0, 7);
export const isMonth = (value: unknown): value is string => typeof value === "string" && isDay(`${value}-01`);
export const addMonths = (month: string, n: number) => {
  const date = toDate(`${month}-01`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + n, 1)).toISOString().slice(0, 7);
};
export const monthRange = (month: string) => ({ first: `${month}-01`, last: addDays(`${addMonths(month, 1)}-01`, -1) });

export const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);

export const earliest = (a: string, b: string) => (a < b ? a : b);

export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

const SATURDAY = 5;
export const lastWorkday = (days: string[]) => days[Math.min(days.length - 1, SATURDAY)];

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("es-VE", { timeZone: "UTC", ...options });
  return (day: string) => f.format(toDate(day));
};

export const longDay = formatter({ weekday: "long", day: "numeric", month: "long" });
export const shortDay = formatter({ weekday: "short", day: "numeric" });
export const dayMonth = formatter({ day: "numeric", month: "short" });
export const dayMonthYear = formatter({ day: "numeric", month: "short", year: "numeric" });
export const monthOnly = formatter({ month: "long" });
const monthYear = formatter({ month: "long", year: "numeric" });
export const monthName = (month: string) => monthYear(`${month}-01`);
export const dayRange = (from: string, to: string) => (from === to ? dayMonth(from) : `${dayMonth(from)} – ${dayMonth(to)}`);
