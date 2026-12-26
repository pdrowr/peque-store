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
  it("lista la ganancia de cada día trabajado y el total a cobrar", () => {
    assert.equal(
      payrollMessage(row(), period),
      [
        "Hola, Ana. ¡Gracias por tu trabajo y por consentir a nuestras clientas! 💖",
        "Aquí tienes tu resumen en *Peque Nails*:",
        "Del 21 dic. al 23 dic. (hasta hoy)",
        "",
        "💅 *Tu ganancia por día*",
        "lun 21: Manos $8,00 + Pies $5,00",
        "mié 23: Manos $12,00",
        "",
        "✨ *Resumen*",
        "Manos: $20,00",
        "Pies: $5,00",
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
    assert.doesNotMatch(message, /Gracias por tu trabajo/);
  });
  it("en una semana pasada muestra el rango completo y el pago registrado", () => {
    const closed: ClosedPayrollRow = { ...row(), week_start: MONDAY, paid_on: "2026-12-26", pay_method: "pago_movil", paid_amount: 27500 };
    const message = payrollMessage(closed, { week: MONDAY, today: "2026-12-28" });
    assert.match(message, /\nSemana del 21 dic\. al 27 dic\.\n/);
    assert.match(message, /Pago registrado: Pago móvil, Bs 27\.500,00 \(26 dic\.\)$/);
  });
});

describe("el resumen solo muestra lo que gana la empleada", () => {
  it("detalla su parte por día y por servicio, sin montos de la clienta ni porcentajes", () => {
    const message = payrollMessage(row(), period);
    assert.equal(
      message,
      [
        "Hola, Ana. ¡Gracias por tu trabajo y por consentir a nuestras clientas! 💖",
        "Aquí tienes tu resumen en *Peque Nails*:",
        "Del 21 dic. al 23 dic. (hasta hoy)",
        "",
        "💅 *Tu ganancia por día*",
        "lun 21: Manos $8,00 + Pies $5,00",
        "mié 23: Manos $12,00",
        "",
        "✨ *Resumen*",
        "Manos: $20,00",
        "Pies: $5,00",
        "*Total a cobrar: $25,00*",
      ].join("\n")
    );
    assert.doesNotMatch(message, /\$50,00|\$30,00|%/);
  });
  it("los días suman exactamente la comisión aunque haya redondeo", () => {
    const detail = [{ label: "Manos", pct: 40, days: [10.01, 10.01, 10.01, 0, 0, 0, 0], total: 30.03, commission: 12.01 }];
    const message = payrollMessage(row({ detail, gross_usd: 30.03, commission_usd: 12.01, net_usd: 12.01 }), period);
    const daily = [...message.matchAll(/^\S+ \d+: Manos \$(\d+),(\d+)$/gm)].map((m) => Number(m[1]) * 100 + Number(m[2]));
    assert.equal(daily.length, 3);
    assert.equal(daily.reduce((a, b) => a + b, 0), 1201);
  });
});
