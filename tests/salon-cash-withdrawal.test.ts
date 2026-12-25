import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeCash } from "@/lib/salon/calc";
import type { Flow } from "@/lib/salon/types";

const [FRIDAY, SATURDAY] = ["2026-12-25", "2026-12-26"];
const cash = (day: string, amount: number): Flow => ({ day, kind: "cobro", method: "efectivo_usd", currency: "USD", amount });
const opening = { usd: 210, ves: 189200 };
const taken = { day: FRIDAY, usd: 230, ves: 189200 };

describe("retiro de efectivo al cerrar la nómina", () => {
  it("deja la caja en 0 ese día y el siguiente", () => {
    const [fri, sat] = computeCash([FRIDAY, SATURDAY], [cash(FRIDAY, 20)], [], opening, [taken]);
    assert.deepEqual([fri.usd.expected, fri.ves.expected, fri.withdrawn], [0, 0, true]);
    assert.deepEqual([sat.usd.expected, sat.ves.expected, sat.withdrawn], [0, 0, false]);
  });
  it("lo que se cobra después del retiro vuelve a sumar", () => {
    const [fri, sat] = computeCash([FRIDAY, SATURDAY], [cash(FRIDAY, 35), cash(SATURDAY, 10)], [], opening, [taken]);
    assert.deepEqual([fri.usd.expected, sat.usd.expected], [15, 25]);
  });
  it("sin retiro el efectivo se mantiene", () => {
    const [fri] = computeCash([FRIDAY], [], [], opening);
    assert.deepEqual([fri.usd.expected, fri.ves.expected, fri.withdrawn], [210, 189200, false]);
  });
});
