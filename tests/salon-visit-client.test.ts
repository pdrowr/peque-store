import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Visit } from "@/lib/salon/types";
import { clientOf, describeVisit, isFromAgenda, serviceText } from "@/lib/salon/visitClient";

const visit = (extra: Partial<Visit>): Visit => ({ id: "v1", day: "2026-12-23", description: "Carla M.S", is_credit: false, settled_on: null, settled_method: null, settled_amount: null, salon_charges: [], ...extra });

describe("clienta de una visita del Diario", () => {
  it("sin elegir a nadie no tiene ficha", () => assert.equal(clientOf(visit({})), null));
  it("la elegida a mano abre su ficha con la visita", () =>
    assert.deepEqual(clientOf(visit({ client_name: "Carla Ruiz", client_phone: "584120000000" })), { name: "Carla Ruiz", phone: "584120000000", fileId: "v1" }));
  it("la que vino de una cita usa los datos de la cita y no se puede cambiar", () => {
    const booked = visit({ agenda_appointments: [{ group_id: "g1", client_name: "Bea", client_phone: null }] });
    assert.deepEqual(clientOf(booked), { name: "Bea", phone: null, fileId: "g1" });
    assert.equal(isFromAgenda(booked), true);
  });
  it("separa el servicio del nombre al elegir la clienta", () => {
    assert.equal(serviceText("Carla M.S + P.S", "Carla Ruiz"), "M.S + P.S");
    assert.equal(serviceText("carla ruíz M.S", "Carla Ruiz"), "M.S");
    assert.equal(serviceText("Carla Ruiz · M.S", "Carla Gómez"), "M.S");
    assert.equal(serviceText("M.S + P.S", "Carla Ruiz"), "M.S + P.S");
    assert.equal(serviceText("", "Carla Ruiz"), "");
  });
  it("sin servicio escrito usa los nombres de lo que se cobró", () => {
    assert.equal(describeVisit("Carla Ruiz", "", ["Manos", "Pies", "Manos"]), "Carla Ruiz · Manos + Pies");
    assert.equal(describeVisit("Carla Ruiz", "M.S", ["Manos"]), "Carla Ruiz · M.S");
  });
});
