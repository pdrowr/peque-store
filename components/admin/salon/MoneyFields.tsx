"use client";

import { METHOD_KEYS, METHODS, type Method } from "@/lib/salon/types";

type AmountProps = { value: string; onChange: (value: string) => void; label: string; symbol: string; id?: string };

export function AmountInput({ value, onChange, label, symbol, id }: AmountProps) {
  return (
    <span className="sal-amount">
      <span aria-hidden="true">{symbol}</span>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" placeholder="0" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

export const methodSymbol = (method: Method) => (METHODS[method].currency === "USD" ? "$" : "Bs");

export function MethodSelect({ value, onChange, label }: { value: Method; onChange: (value: Method) => void; label: string }) {
  return (
    <select className="adm-input sal-method" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Method)}>
      {METHOD_KEYS.map((key) => <option key={key} value={key}>{METHODS[key].label}</option>)}
    </select>
  );
}
