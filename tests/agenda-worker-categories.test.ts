import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { workerCategories } from "@/lib/agenda/services";

const services = [
  { category: "Manos", is_addon: false, worker_ids: ["ana"] },
  { category: "Pies", is_addon: false, worker_ids: ["ana", "bea"] },
  { category: "Manos", is_addon: true, worker_ids: ["ana", "bea", "carla"] },
];

describe("lo que hace cada persona en la página de reservas", () => {
  it("no cuenta los adicionales de quien solo hace pies", () => {
    assert.deepEqual(workerCategories(services, "bea"), ["Pies"]);
  });
  it("muestra todas las categorías de sus servicios principales", () => {
    assert.deepEqual(workerCategories(services, "ana"), ["Manos", "Pies"]);
  });
  it("quien solo hace adicionales muestra la categoría de esos", () => {
    assert.deepEqual(workerCategories(services, "carla"), ["Manos"]);
  });
});
