import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nearestOpenDay } from "@/lib/agenda/slots";

const days = [{ day: "2026-12-25", starts: [] }, { day: "2026-12-26", starts: [480] }, { day: "2026-12-27", starts: [] }, { day: "2026-12-28", starts: [600] }];

describe("día con que abre el formulario de cita", () => {
  it("usa el día pedido si tiene horas", () => assert.equal(nearestOpenDay(days, "2026-12-28"), "2026-12-28"));
  it("si no tiene horas, usa el siguiente que tenga", () => assert.equal(nearestOpenDay(days, "2026-12-27"), "2026-12-28"));
  it("si está fuera de la agenda abierta, usa el último con horas", () => assert.equal(nearestOpenDay(days, "2027-03-01"), "2026-12-28"));
  it("sin día pedido usa el primero con horas", () => assert.equal(nearestOpenDay(days, null), "2026-12-26"));
  it("si ningún día tiene horas no elige ninguno", () => assert.equal(nearestOpenDay([days[0]], "2026-12-25"), null));
});
