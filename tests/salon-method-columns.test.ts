import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { methodColumns, paidByMethod } from "@/lib/salon/calc";
import type { Method, Visit } from "@/lib/salon/types";

const day = "2026-12-28";
const visit = (id: string, method: Method, amount: number): Visit => ({
  id, day, description: "Ana", is_credit: false, settled_on: null, settled_method: null, settled_amount: null,
  salon_charges: [{ id, line_id: "l1", method, amount }],
});

describe("columnas por medio de pago", () => {
  it("separa el efectivo en dólares del efectivo en bolívares", () => {
    const paid = paidByMethod([visit("a", "efectivo_usd", 50), visit("b", "efectivo_bs", 15400), visit("c", "pago_movil", 75900)], { [day]: 1100 });
    assert.deepEqual(paid, { pago_movil: 69, efectivo_bs: 14, efectivo_usd: 50, zelle: 0, punto: 0 });
  });
  it("un pendiente cobrado cuenta en el medio con que se pagó", () => {
    const settled: Visit = { ...visit("a", "pago_movil", 22000), is_credit: true, settled_on: day, settled_method: "efectivo_usd", settled_amount: 20 };
    const paid = paidByMethod([settled], { [day]: 1100 });
    assert.equal(paid.efectivo_usd, 20);
    assert.equal(paid.pago_movil, 0);
  });
  it("Zelle y Punto solo aparecen si se usaron", () => {
    assert.deepEqual(methodColumns(() => false), ["pago_movil", "efectivo_bs", "efectivo_usd"]);
    assert.deepEqual(methodColumns((m) => m === "zelle"), ["pago_movil", "efectivo_bs", "efectivo_usd", "zelle"]);
  });
});
