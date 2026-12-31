import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fromFirstOpen } from "@/lib/agenda/slots";

const closed = (day: string) => ({ day, starts: [] });
const open = (day: string) => ({ day, starts: [480] });

describe("calendario de reservas durante las vacaciones", () => {
  it("empieza en el primer día con horas", () => {
    const days = [closed("2027-01-09"), closed("2027-01-10"), open("2027-01-11"), closed("2027-01-12"), open("2027-01-13")];
    assert.deepEqual(fromFirstOpen(days).map((d) => d.day), ["2027-01-11", "2027-01-12", "2027-01-13"]);
  });
  it("no cambia si hoy ya hay horas", () => assert.equal(fromFirstOpen([open("2027-01-11"), closed("2027-01-12")]).length, 2));
  it("si no queda ninguna hora muestra todos los días", () => assert.equal(fromFirstOpen([closed("2027-01-09"), closed("2027-01-10")]).length, 2));
});
