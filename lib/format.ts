const usd = (fractionDigits: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: fractionDigits, maximumFractionDigits: 2 });

export const USD = (n: number) => usd(Number.isInteger(Number(n)) ? 0 : 2).format(Number(n));

export const roundMoney = (n: number) => Math.round(n * 100) / 100;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
