import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { moveTo } from "../lib/salon/order";

describe("orden de las personas en el calendario", () => {
  const ids = ["ana", "bea", "carla", "diana"];

  it("mueve a la izquierda y a la derecha", () => {
    assert.deepEqual(moveTo(ids, "bea", "ana"), ["bea", "ana", "carla", "diana"]);
    assert.deepEqual(moveTo(ids, "bea", "carla"), ["ana", "carla", "bea", "diana"]);
  });
  it("salta a quien no atiende ese día", () => {
    assert.deepEqual(moveTo(ids, "diana", "ana"), ["diana", "ana", "bea", "carla"]);
    assert.deepEqual(moveTo(ids, "ana", "carla"), ["bea", "carla", "ana", "diana"]);
  });
  it("no cambia nada si la persona ya no existe", () => {
    assert.deepEqual(moveTo(ids, "elena", "ana"), ids);
  });
});
