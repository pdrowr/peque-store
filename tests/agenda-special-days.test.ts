import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shiftsFor } from "@/lib/agenda/slots";
import { groupSpecialDays, specialDays } from "@/lib/agenda/specialDays";
import type { Exception, Shift } from "@/lib/agenda/types";

const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6];
const MORNING: Shift = [480, 570];
const special = (day: string, extra: Partial<Exception> = {}): Exception => ({ id: day, day, worker_id: null, shifts: [], ...extra });

describe("rango de días especiales", () => {
  it("cierra todos los días del rango, incluso al cruzar el año", () => {
    assert.deepEqual(specialDays("2026-12-31", "2027-01-03", [], MONDAY_TO_SATURDAY), ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });
  it("un horario especial no abre el domingo que cae dentro del rango", () => {
    assert.deepEqual(specialDays("2027-01-02", "2027-01-04", [480], MONDAY_TO_SATURDAY), ["2027-01-02", "2027-01-04"]);
  });
  it("una sola fecha sí puede abrir un domingo", () => {
    assert.deepEqual(specialDays("2027-01-03", "2027-01-03", [480], MONDAY_TO_SATURDAY), ["2027-01-03"]);
  });
  it("un día cerrado deja a la persona sin horas", () => {
    const hours = [{ worker_id: "ana", weekday: 4, shifts: [MORNING] }];
    assert.deepEqual(shiftsFor("ana", "2026-12-31", { hours, exceptions: [] }), [MORNING]);
    assert.deepEqual(shiftsFor("ana", "2026-12-31", { hours, exceptions: [special("2026-12-31")] }), []);
  });
});

describe("lista de días especiales", () => {
  it("junta fechas seguidas de la misma persona con el mismo horario", () => {
    const [only, ...rest] = groupSpecialDays([special("2027-01-02"), special("2026-12-31"), special("2027-01-01")]);
    assert.deepEqual([only.from, only.to, only.ids.length, rest.length], ["2026-12-31", "2027-01-02", 3, 0]);
  });
  it("separa si cambia la persona, el horario o hay un día en medio", () => {
    const rows = [special("2027-01-01"), special("2027-01-02", { shifts: [MORNING] }), special("2027-01-01", { id: "b", worker_id: "ana" }), special("2027-01-05")];
    assert.equal(groupSpecialDays(rows).length, 4);
  });
});
