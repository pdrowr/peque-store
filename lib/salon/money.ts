import { METHODS, type Currency, type Method } from "./types";

export const cents = (n: number) => Math.round(Number((n * 100).toFixed(6))) / 100;

export const sum = (values: number[]) => cents(values.reduce((a, b) => a + b, 0));

export const toUsd = (amount: number, method: Method, rate: number) =>
  METHODS[method].currency === "USD" ? amount : amount / rate;

const decimals = (min: number, max: number) => new Intl.NumberFormat("es-VE", { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: true });
const plain = decimals(2, 2);
const precise = decimals(2, 4);

const signed = (n: number, prefix: string) => `${n < 0 ? "−" : ""}${prefix}${plain.format(Math.abs(n))}`;

export const formatUsd = (n: number) => signed(n, "$");
export const formatVes = (n: number) => signed(n, "Bs ");
export const formatMoney = (n: number, currency: Currency) => (currency === "USD" ? formatUsd(n) : formatVes(n));
export const formatRate = (n: number) => precise.format(n);

const toNumber = (normalized: string) => (/^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null);

// A lone dot is ambiguous: "1.500" typed in Venezuela means fifteen hundred bolívares, never 1,5.
export function parseAmount(raw: string): number | null {
  const text = raw.replace(/\s/g, "");
  if (text.includes(",")) return toNumber(text.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return toNumber(text.replace(/\./g, ""));
  return toNumber(text);
}

export function parseRate(raw: string): number | null {
  const text = raw.replace(/\s/g, "");
  return text.includes(",") ? toNumber(text.replace(/\./g, "").replace(",", ".")) : toNumber(text);
}

export const amountToInput = (n: number) => String(n).replace(".", ",");
