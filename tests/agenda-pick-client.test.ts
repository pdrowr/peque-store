import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findTwin, matchesSearch, type KnownClient } from "@/lib/agenda/clients";

const known = (client_name: string, client_phone: string | null): KnownClient => ({ client_key: client_phone ?? `nombre:${client_name.toLowerCase()}`, client_name, client_phone, last_visit: null });
const clients = [known("Ana Pérez", "584120000001"), known("Bea", null)];

describe("elegir o crear la clienta al agendar", () => {
  it("busca sin importar acentos y también por teléfono", () => {
    assert.equal(matchesSearch(clients[0], "perez"), true);
    assert.equal(matchesSearch(clients[0], "0412 000 0001"), true);
    assert.equal(matchesSearch(clients[1], "perez"), false);
  });
  it("no crea una segunda ficha con un teléfono que ya existe", () => {
    const twin = findTwin(clients, "Carla", "584120000001");
    assert.equal(twin?.client.client_name, "Ana Pérez");
    assert.equal(twin?.sameFile, true);
  });
  it("no mezcla en silencio a dos clientas sin teléfono con el mismo nombre", () => assert.equal(findTwin(clients, "  BEA ", null)?.sameFile, true));
  it("pregunta, sin impedirlo, cuando solo coincide el nombre", () => {
    assert.equal(findTwin(clients, "ana  perez", "584120000009")?.sameFile, false);
    assert.equal(findTwin(clients, "Bea", "584120000009")?.sameFile, false);
  });
  it("deja crear a una clienta que no se parece a ninguna", () => assert.equal(findTwin(clients, "Carla", null), null));
});
