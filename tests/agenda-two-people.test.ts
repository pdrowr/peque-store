import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GroupedAppointment } from "@/lib/agenda/types";
import { isPossible, keepPossible, oncePerVisit, peopleFor, pickPeople, splitVisit, wholeVisit } from "@/lib/agenda/visit";

const service = (id: string, category: string, worker_ids: string[], is_addon = false) => ({ id, category, worker_ids, is_addon });
const manicure = service("manicure", "Manos", ["ana", "bea"]);
const pedicure = service("pedicure", "Pies", ["ana", "bea", "carla"]);
const design = service("diseño", "Manos", ["ana", "bea"], true);
const nails = service("uñas", "Manos", ["ana", "bea", "carla"], true);
const ids = (parts: { id: string }[][]) => parts.map((p) => p.map((s) => s.id));

describe("manos y pies en el mismo bloque", () => {
  it("una sola parte de la visita la hace una sola persona", () => {
    assert.deepEqual(ids(splitVisit([manicure, design], "ana")), [["manicure", "diseño"]]);
    assert.deepEqual(peopleFor([[manicure, design]], null), [["ana", "bea"]]);
  });
  it("quien se elige hace lo primero que se marcó y otra persona hace lo demás", () => {
    assert.deepEqual(ids(splitVisit([manicure, pedicure, design], "ana")), [["manicure", "diseño"], ["pedicure"]]);
    assert.deepEqual(ids(splitVisit([pedicure, manicure], "ana")), [["pedicure"], ["manicure"]]);
    assert.deepEqual(peopleFor(splitVisit([manicure, pedicure], "ana"), "ana"), [["ana"], ["bea", "carla"]]);
  });
  it("si la persona elegida solo hace pies, las manos van con otra aunque se marquen primero", () => {
    const parts = splitVisit([manicure, pedicure], "carla");
    assert.deepEqual(ids(parts), [["pedicure"], ["manicure"]]);
    assert.deepEqual(peopleFor(parts, "carla"), [["carla"], ["ana", "bea"]]);
  });
  it("un adicional no obliga a elegir a otra persona", () => {
    assert.deepEqual(ids(splitVisit([pedicure, nails], "carla")), [["pedicure", "uñas"]]);
    assert.equal(isPossible([pedicure, nails], "carla"), true);
    assert.equal(isPossible([pedicure, design], "carla"), false);
  });
  it("nunca asigna la misma persona a las dos partes", () => {
    assert.deepEqual(pickPeople([["ana", "bea"], ["ana"]]), ["bea", "ana"]);
    assert.deepEqual(pickPeople([["ana"], ["ana", "carla"]]), ["ana", "carla"]);
    assert.equal(pickPeople([["ana"], ["ana"]]), null);
    assert.equal(pickPeople([["ana"], []]), null);
    assert.equal(isPossible([service("m", "Manos", ["ana"]), service("p", "Pies", ["ana"])], "ana"), false);
  });
  it("respeta a la segunda persona elegida", () => {
    assert.deepEqual(peopleFor(splitVisit([manicure, pedicure], "ana"), "ana", "carla"), [["ana"], ["carla"]]);
    assert.equal(pickPeople(peopleFor(splitVisit([manicure, pedicure], "ana"), "ana", "ana")), null);
  });
  it("al quitar un servicio descarta lo que ya nadie puede hacer", () => {
    assert.deepEqual(keepPossible([manicure, design], "carla"), []);
    assert.deepEqual(keepPossible([design, pedicure, nails], "carla").map((s) => s.id), ["pedicure", "uñas"]);
  });
  it("cuenta y describe las dos partes como una sola visita", () => {
    const part = (id: string, worker_id: string, name: string): GroupedAppointment => ({
      id, group_id: "g", worker_id, day: "2026-12-28", starts: 480, ends: 570, client_name: "Clienta", client_phone: null, status: "confirmed", visit_id: null,
      items: [{ id, appointment_id: id, service_id: id, line_id: id, name, minutes: 90, quantity: 1, price_usd: 12 }],
    });
    const parts = [part("1", "ana", "Manicure"), part("2", "carla", "Pedicure")];
    const visit = wholeVisit(parts, (id) => (id === "ana" ? "Ana" : "Carla"));
    assert.equal(oncePerVisit(parts).length, 1);
    assert.equal(visit.workerName, "Ana y Carla");
    assert.deepEqual(visit.appointment.items.map((i) => i.name), ["Manicure (Ana)", "Pedicure (Carla)"]);
    assert.equal(wholeVisit([parts[0]], () => "Ana").appointment.items[0].name, "Manicure");
  });
});
