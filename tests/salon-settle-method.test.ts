import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { expectedMethod } from "@/lib/salon/calc";
import type { Method } from "@/lib/salon/types";

const visit = (...methods: Method[]) => ({ salon_charges: methods.map((method, i) => ({ id: `c${i}`, line_id: `l${i}`, method, amount: 10 })) });

describe("método con el que abre el registro de un pago", () => {
  it("usa el método anotado en la visita", () => {
    assert.equal(expectedMethod(visit("efectivo_usd", "efectivo_usd")), "efectivo_usd");
    assert.equal(expectedMethod(visit("zelle")), "zelle");
  });
  it("vuelve a Pago móvil si la visita mezcla métodos o no tiene montos", () => {
    assert.equal(expectedMethod(visit("efectivo_usd", "pago_movil")), "pago_movil");
    assert.equal(expectedMethod(visit()), "pago_movil");
  });
});
