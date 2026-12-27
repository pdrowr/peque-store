export const METHODS = {
  efectivo_usd: { label: "Efectivo $", currency: "USD", cash: true },
  zelle: { label: "Zelle", currency: "USD", cash: false },
  efectivo_bs: { label: "Efectivo Bs", currency: "VES", cash: true },
  pago_movil: { label: "Pago móvil", currency: "VES", cash: false },
  punto: { label: "Punto", currency: "VES", cash: false },
} as const;

export type Method = keyof typeof METHODS;
export const DEFAULT_METHOD: Method = "pago_movil";
export type Currency = "USD" | "VES";
export type RateKind = "USD" | "EUR";

export const METHOD_KEYS = Object.keys(METHODS) as [Method, ...Method[]];

export type Worker = { id: string; name: string; is_owner: boolean; active: boolean; sort_order: number; phone?: string | null; visit_minutes?: number | null };
export type Line = { id: string; worker_id: string; label: string; commission_pct: number; active: boolean; sort_order: number };
export type Day = {
  day: string;
  rate_kind: RateKind;
  rate: number;
  is_custom: boolean;
  bcv_usd: number | null;
  bcv_eur: number | null;
  counted_usd: number | null;
  counted_ves: number | null;
};
export type Charge = { id: string; line_id: string; method: Method; amount: number };
export type Visit = {
  id: string;
  day: string;
  description: string;
  is_credit: boolean;
  settled_on: string | null;
  settled_method: Method | null;
  settled_amount: number | null;
  client_name?: string | null;
  client_phone?: string | null;
  agenda_appointments?: { group_id: string; client_name: string; client_phone: string | null }[];
  salon_charges: Charge[];
};
export type Expense = { id: string; day: string; description: string; method: Method; amount: number };
export type LoggedExpense = Expense & { created_at: string };
export type Advance = { id: string; day: string; worker_id: string; note: string | null; method: Method; amount: number };
export type FlowKind = "cobro" | "gasto" | "vale" | "nomina";
export type Flow = { day: string; kind: FlowKind; method: Method; currency: Currency; amount: number };

export type PayrollLine = { label: string; pct: number; days: number[]; total: number; commission: number };
export type PayrollRow = {
  worker_id: string;
  worker_name: string;
  detail: PayrollLine[];
  gross_usd: number;
  commission_usd: number;
  advances_usd: number;
  carry_usd: number;
  net_usd: number;
};
export type ClosedPayrollRow = PayrollRow & {
  week_start: string;
  paid_on: string;
  pay_method: Method;
  paid_amount: number;
};
export type StoredPayrollRow = ClosedPayrollRow & { paid_through: string; closed_at: string };
