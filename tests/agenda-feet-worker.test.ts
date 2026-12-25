import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isPossible, pickPeople, planVisit } from "@/lib/agenda/visit";

const service = (id: string, category: string, worker_ids: string[], is_addon = false) => ({ id, category, worker_ids, is_addon });
const manicure = service("manicure", "Manos", ["ana", "bea"]);
const pedicure = service("pedicure", "Pies", ["ana", "bea", "carla"]);
const design = service("diseño", "Manos", ["ana", "bea"], true);
const nails = service("uñas", "Manos", ["ana", "bea", "carla"], true);

describe("pies asignados por defecto", () => {
  it("la elegida hace las manos y los pies van con la persona asignada, sin importar el orden", () => {
    for (const chosen of [[manicure, pedicure, design], [pedicure, design, manicure]]) {
      const { parts, people } = planVisit(chosen, "ana", "carla");
      assert.deepEqual(parts.map((p) => p.map((s) => s.id).sort()), [["diseño", "manicure"], ["pedicure"]]);
      assert.deepEqual(people, [["ana"], ["carla"]]);
    }
  });
  it("si solo hay pies también van con la persona asignada", () => {
    assert.deepEqual(planVisit([pedicure], "ana", "carla").people, [["carla"]]);
    assert.deepEqual(planVisit([pedicure, nails], "bea", "carla").people, [["carla"]]);
  });
  it("las manos solas no cambian de persona", () => {
    assert.deepEqual(planVisit([manicure, design], "ana", "carla").people, [["ana"]]);
  });
  it("con cualquiera, las manos quedan para alguien distinto de quien hace los pies", () => {
    assert.deepEqual(pickPeople(planVisit([manicure, pedicure], null, "bea").people), ["ana", "bea"]);
  });
  it("si eligen para manos a la asignada, los pies pasan a otra persona", () => {
    assert.deepEqual(planVisit([manicure, pedicure], "ana", "ana").people, [["ana"], ["bea", "carla"]]);
  });
  it("sin persona asignada, o si no hace ese servicio, los pies los hace quien pueda", () => {
    const deluxe = service("deluxe", "Pies", ["ana", "bea"]);
    assert.deepEqual(planVisit([manicure, pedicure], "ana", null).people, [["ana"], ["bea", "carla"]]);
    assert.deepEqual(planVisit([manicure, deluxe], "ana", "carla").people, [["ana"], ["bea"]]);
    assert.equal(isPossible([deluxe], "ana", "carla"), true);
  });
});
