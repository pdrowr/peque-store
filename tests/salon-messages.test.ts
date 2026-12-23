import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { payrollMessage } from "@/lib/salon/messages";
import type { ClosedPayrollRow, PayrollRow } from "@/lib/salon/types";

const MONDAY = "2026-12-21";
const WEDNESDAY = "2026-12-23";
const period = { week: MONDAY, today: WEDNESDAY };

const row = (extra: Partial<PayrollRow> = {}): PayrollRow => ({
  worker_id: "w1",
  worker_name: "Ana López",
  detail: [
    { label: "Manos", pct: 40, days: [20, 0, 30, 0, 0, 0, 0], total: 50, commission: 20 },
    { label: "Pies", pct: 50, days: [10, 0, 0, 0, 0, 0, 0], total: 10, commission: 5 },
    { label: "Cejas", pct: 40, days: [0, 0, 0, 0, 0, 0, 0], total: 0, commission: 0 },
  ],
  gross_usd: 60,
  commission_usd: 25,
  advances_usd: 0,
  carry_usd: 0,
  net_usd: 25,
  ...extra,
});

describe("resumen de nómina por WhatsApp", () => {
  it("lista los servicios de cada día trabajado y el total a cobrar", () => {
    assert.equal(
      payrollMessage(row(), period),
      [
        "Hola, Ana. Este es tu resumen en *Peque Nails*.",
        "Del 21 dic. al 23 dic. (hasta hoy)",
        "",
        "*Tus servicios*",
        "lun 21: Manos $20,00 + Pies $10,00",
        "mié 23: Manos $30,00",
        "",
        "*Tu ganancia*",
        "Manos: 40% de $50,00 = $20,00",
        "Pies: 50% de $10,00 = $5,00",
        "*Total a cobrar: $25,00*",
      ].join("\n")
    );
  });
  it("resta los vales y el saldo anterior", () => {
    const message = payrollMessage(row({ advances_usd: 8, carry_usd: -2, net_usd: 15 }), period);
    assert.match(message, /Vales: −\$8,00\nSaldo anterior: −\$2,00\n\*Total a cobrar: \$15,00\*$/);
  });
  it("no promete un pago negativo cuando los vales superan la ganancia", () => {
    const message = payrollMessage(row({ advances_usd: 30, net_usd: -5 }), period);
    assert.match(message, /\*Total a cobrar: \$0,00\*\nQuedan \$5,00 por descontar la próxima semana\.$/);
  });
  it("avisa cuando no hay servicios", () => {
    const message = payrollMessage(row({ detail: [], gross_usd: 0, commission_usd: 0, net_usd: 0 }), period);
    assert.match(message, /Sin servicios registrados\./);
  });
  it("en una semana pasada muestra el rango completo y el pago registrado", () => {
    const closed: ClosedPayrollRow = { ...row(), week_start: MONDAY, paid_on: "2026-12-26", pay_method: "pago_movil", paid_amount: 27500 };
    const message = payrollMessage(closed, { week: MONDAY, today: "2026-12-28" });
    assert.match(message, /\nSemana del 21 dic\. al 27 dic\.\n/);
    assert.match(message, /Pago registrado: Pago móvil, Bs 27\.500,00 \(26 dic\.\)$/);
  });
});
