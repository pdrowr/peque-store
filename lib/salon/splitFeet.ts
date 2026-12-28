import { amountToInput, halves, parseAmount } from "./money";

type Entry = { key: number; lineId: string; raw: string };
type FeetLine = { id: string; label: string; active: boolean };

const isFilled = (entry: Entry) => entry.raw.trim() !== "";
const isFeet = (line: FeetLine) => /^pies?\b/i.test(line.label.trim());

export function feetPartners<L extends FeetLine>(entries: Entry[], lines: L[], lineId: string): L[] {
  const feet = lines.filter(isFeet);
  const others = feet.filter((l) => l.id !== lineId);
  const own = entries.filter((e) => e.lineId === lineId && isFilled(e));
  const alreadySplit = entries.some((e) => isFilled(e) && others.some((l) => l.id === e.lineId));
  if (others.length === feet.length || alreadySplit || own.length === 0 || own.some((e) => !parseAmount(e.raw))) return [];
  return others.filter((l) => l.active);
}

export function splitFeet<E extends Entry>(entries: E[], fromLine: string, toLine: string): E[] {
  const nextKey = Math.max(...entries.map((e) => e.key)) + 1;
  const shares = entries
    .filter((e) => e.lineId === fromLine && isFilled(e))
    .map((e, i) => ({ entry: e, amounts: halves(parseAmount(e.raw) ?? 0), key: nextKey + i }));
  const added = shares.map(({ entry, amounts, key }) => ({ ...entry, key, lineId: toLine, raw: amountToInput(amounts[1]), saved: undefined }));
  const kept = entries.map((e) => {
    const share = shares.find((s) => s.entry.key === e.key);
    return share ? { ...e, raw: amountToInput(share.amounts[0]) } : e;
  });
  const at = kept.findIndex((e) => e.lineId === toLine);
  const place = at < 0 ? kept.length : at;
  return [...kept.slice(0, place), ...added, ...kept.slice(place).filter((e) => e.lineId !== toLine)];
}
