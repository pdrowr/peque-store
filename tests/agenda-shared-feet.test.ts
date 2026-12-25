import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lanesFor } from "@/lib/agenda/slots";
import { sharesSlot } from "@/lib/agenda/visit";

const service = (category: string, is_addon = false) => ({ category, is_addon, worker_ids: ["ana", "carla"] });

describe("pies que comparten bloque", () => {
  it("solo aplica a los pies de la persona asignada", () => {
    assert.equal(sharesSlot([service("Pies"), service("Manos", true)], "carla", "carla"), true);
    assert.equal(sharesSlot([service("Pies")], "ana", "carla"), false);
    assert.equal(sharesSlot([service("Pies")], "ana", null), false);
  });
  it("las manos nunca comparten bloque", () => {
    assert.equal(sharesSlot([service("Manos")], "carla", "carla"), false);
    assert.equal(sharesSlot([service("Pies"), service("Manos")], "carla", "carla"), false);
    assert.equal(sharesSlot([service("Pies", true)], "carla", "carla"), false);
  });
});

describe("citas a la misma hora en el calendario", () => {
  it("van una al lado de la otra", () => {
    const { lanes, count } = lanesFor([{ id: "a", starts: 480, ends: 570 }, { id: "b", starts: 480, ends: 570 }, { id: "c", starts: 540, ends: 630 }]);
    assert.equal(count, 3);
    assert.equal(new Set(lanes.values()).size, 3);
  });
  it("las que van seguidas usan el mismo carril", () => {
    const { lanes, count } = lanesFor([{ id: "b", starts: 570, ends: 660 }, { id: "a", starts: 480, ends: 570 }]);
    assert.equal(count, 1);
    assert.deepEqual([lanes.get("a"), lanes.get("b")], [0, 0]);
  });
  it("una columna vacía mantiene un carril", () => assert.equal(lanesFor([]).count, 1));
});
