import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeProduction, splitAtClosing } from "../lib/salon/calc";
import { payrollMessage } from "../lib/salon/messages";
import { sum } from "../lib/salon/money";
import type { Flow, LoggedExpense, PayrollRow } from "../lib/salon/types";

const CLOSING = { paid_through: "2026-12-23", closed_at: "2026-12-24T15:00:00.123456+00:00" };
const flow = (day: string, kind: Flow["kind"], amount: number): Flow => ({ day, kind, method: "pago_movil", currency: "VES", amount });
const expense = (day: string, amount: number, created_at: string): LoggedExpense => ({ id: created_at, day, description: "Acetona", method: "pago_movil", amount, created_at });
const total = (flows: Flow[], kind?: Flow["kind"]) => sum(flows.filter((f) => !kind || f.kind === kind).map((f) => f.amount));

describe("resumen después de cerrar hasta un día", () => {
  const week = [flow("2026-12-21", "cobro", 1000), flow("2026-12-22", "vale", -50), flow("2026-12-24", "nomina", -400)];
  const early = expense("2026-12-22", 300, "2026-12-22T15:00:00+00:00");

  it("arranca en cero y deja el pago de nómina en el cierre aunque se pague al día siguiente", () => {
    const { closing, since } = splitAtClosing([...week, flow("2026-12-22", "gasto", -300)], [early], CLOSING);
    assert.equal(total(since), 0);
    assert.equal(total(closing), 250);
  });

  it("cuenta aparte lo trabajado, gastado y adelantado en los días que siguen abiertos", () => {
    const saturday = [flow("2026-12-26", "cobro", 500), flow("2026-12-26", "vale", -40)];
    const { closing, since } = splitAtClosing([...week, ...saturday], [early, expense("2026-12-26", 60, "2026-12-26T20:00:00+00:00")], CLOSING);
    assert.equal(total(since), 400);
    assert.equal(total(closing), 250);
  });

  it("un gasto anotado después cuenta aparte, aunque sea de un día ya cerrado", () => {
    const { closing, since } = splitAtClosing(week, [early, expense("2026-12-22", 120, "2026-12-24T18:00:00+00:00")], CLOSING);
    assert.equal(total(since), -120);
    assert.equal(total(closing, "gasto"), -300);
  });
});

describe("semana pagada en dos partes", () => {
  const row = (days: number[], pct = 40): PayrollRow => {
    const usd = sum(days);
    const commission = sum([(usd * pct) / 100]);
    return { worker_id: "ana", worker_name: "Ana", detail: [{ label: "Manos", pct, days, total: usd, commission }], gross_usd: usd, commission_usd: commission, advances_usd: 0, carry_usd: 0, net_usd: commission };
  };
  const paid = row([20, 0, 30, 0, 0, 0, 0]);
  const saturday = row([0, 0, 0, 0, 0, 25, 0]);

  it("la producción junta lo pagado y lo pendiente en una sola fila", () => {
    const [ana, ...rest] = mergeProduction([saturday, paid]);
    assert.equal(rest.length, 0);
    assert.deepEqual(ana.detail, [{ label: "Manos", pct: 40, days: [20, 0, 30, 0, 0, 25, 0], total: 75, commission: 30 }]);
  });

  it("no repite el servicio en cero si su porcentaje cambió después del cierre", () => {
    const [ana] = mergeProduction([row([0, 0, 0, 0, 0, 0, 0], 50), paid]);
    assert.deepEqual(ana.detail.map((l) => l.pct), [40]);
  });

  it("el WhatsApp dice solo los días de ese pago", () => {
    const period = { week: "2026-12-21", today: "2026-12-26" };
    assert.match(payrollMessage(paid, { ...period, from: "2026-12-21", through: "2026-12-23" }), /\nDel 21 dic\. al 23 dic\.\n/);
    assert.match(payrollMessage(saturday, { ...period, from: "2026-12-24", through: "2026-12-26" }), /\nDel 24 dic\. al 26 dic\. \(hasta hoy\)\n/);
  });
});
