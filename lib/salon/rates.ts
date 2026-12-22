import { addDays, today } from "./dates";

const API = "https://ve.dolarapi.com/v1";
const MAX_DAYS_WITHOUT_PUBLICATION = 7;

export type BcvRates = { usd: number; eur: number };

async function getJson(path: string, revalidate: number): Promise<unknown> {
  try {
    const res = await fetch(`${API}/${path}`, { next: { revalidate }, signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const asRate = (value: unknown) => (typeof value === "number" && value > 0 ? Math.round(value * 10_000) / 10_000 : null);

export function parseQuotes(payload: unknown): BcvRates | null {
  if (!Array.isArray(payload)) return null;
  const official = (currency: string) =>
    asRate(payload.find((q) => q?.moneda === currency && q?.fuente === "oficial")?.promedio);
  const usd = official("USD");
  const eur = official("EUR");
  return usd && eur ? { usd, eur } : null;
}

async function historical(day: string): Promise<BcvRates | null> {
  const path = day.replaceAll("-", "/");
  const [usd, eur] = await Promise.all(
    ["dolares", "euros"].map(async (kind) => {
      const quote = (await getJson(`historicos/${kind}/oficial/${path}`, 86_400)) as { promedio?: unknown } | null;
      return asRate(quote?.promedio);
    })
  );
  return usd && eur ? { usd, eur } : null;
}

export async function fetchBcvRates(day: string): Promise<BcvRates | null> {
  if (day >= today()) return parseQuotes(await getJson("cotizaciones", 900));
  for (let back = 0; back < MAX_DAYS_WITHOUT_PUBLICATION; back++) {
    const rates = await historical(addDays(day, -back));
    if (rates) return rates;
  }
  return null;
}
