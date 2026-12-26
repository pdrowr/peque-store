import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchAll } from "@/lib/fetchAll";
import { addMonths, isMonth, monthRange } from "@/lib/salon/dates";
import { buildMonthReport, summarizeMonth } from "@/lib/salon/report";
import type { Flow, Line, Method, Visit, Worker } from "@/lib/salon/types";

const rates = { "2027-01-05": 1000, "2027-01-20": 2000 };
const flow = (day: string, kind: Flow["kind"], method: Method, amount: number): Flow => ({ day, kind, method, currency: method === "efectivo_usd" ? "USD" : "VES", amount });
const visit = (id: string, line_id: string, amount: number, extra: Partial<Visit> = {}): Visit => ({
  id, day: "2027-01-05", description: "Ana", is_credit: false, settled_on: null, settled_method: null, settled_amount: null,
  salon_charges: [{ id, line_id, method: "pago_movil", amount }], ...extra,
});
const workers: Worker[] = ["Ana", "Bea", "Carla"].map((name, i) => ({ id: `w${i + 1}`, name, is_owner: i === 0, active: true, sort_order: i }));
const lines: Line[] = ["w1", "w2", "w2"].map((worker_id, i) => ({ id: `l${i + 1}`, worker_id, label: "Manos", commission_pct: 40, active: true, sort_order: i }));
const empty = { flows: [], visits: [], rates: {} };

describe("resumen del mes", () => {
  it("convierte cada bolívar con la tasa de su día y resta gastos, nómina y vales", () => {
    const flows = [flow("2027-01-05", "cobro", "pago_movil", 50_000), flow("2027-01-20", "cobro", "pago_movil", 50_000), flow("2027-01-05", "gasto", "efectivo_usd", -5), flow("2027-01-20", "nomina", "pago_movil", -20_000), flow("2027-01-05", "vale", "efectivo_usd", -3)];
    assert.deepEqual(summarizeMonth(flows, rates), { income: 75, expenses: 5, payroll: 13, profit: 57 });
  });
  it("puede dar pérdida", () => assert.equal(summarizeMonth([flow("2027-01-05", "gasto", "efectivo_usd", -5)], rates).profit, -5));
  it("queda en cero sin movimientos", () => assert.deepEqual(summarizeMonth([], {}), { income: 0, expenses: 0, payroll: 0, profit: 0 }));
  it("avisa si falta la tasa en vez de inventarla", () => assert.throws(() => summarizeMonth([flow("2027-01-06", "cobro", "pago_movil", 1)], rates), /Falta la tasa/));
});

describe("reporte mensual", () => {
  it("junta lo producido en todas las columnas de cada persona, de mayor a menor", () => {
    const report = buildMonthReport({ flows: [], rates, visits: [visit("1", "l1", 10_000), visit("2", "l2", 20_000), visit("3", "l3", 5_000)] }, empty, { workers, lines });
    assert.deepEqual(report.workers.map((w) => [w.name, w.current]), [["Bea", 25], ["Ana", 10]]);
  });
  it("cuenta lo pendiente como producido y lo muestra por cobrar", () => {
    const report = buildMonthReport({ flows: [], rates, visits: [visit("1", "l1", 10_000, { is_credit: true })] }, empty, { workers, lines });
    assert.equal(report.owed, 10);
    assert.equal(report.workers[0].current, 10);
    assert.equal(report.current.income, 0);
  });
  it("no compara con un mes sin registros", () => assert.equal(buildMonthReport(empty, empty, { workers, lines }).previous, null));
});

describe("meses", () => {
  it("cruza el año", () => { assert.equal(addMonths("2026-12", 1), "2027-01"); assert.equal(addMonths("2027-01", -1), "2026-12"); });
  it("conoce el último día", () => assert.deepEqual(monthRange("2028-02"), { first: "2028-02-01", last: "2028-02-29" }));
  it("rechaza meses inválidos", () => { assert.equal(isMonth("2027-13"), false); assert.equal(isMonth("2027-1"), false); assert.equal(isMonth(undefined), false); });
});

it("lee todas las páginas cuando hay más de mil filas", async () => {
  const all = Array.from({ length: 2300 }, (_, i) => i);
  assert.deepEqual(await fetchAll<number>(async (from, to) => ({ data: all.slice(from, to + 1), error: null })), all);
});
