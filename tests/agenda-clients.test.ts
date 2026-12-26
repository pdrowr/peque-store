import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterClients, isAway, remindersOf, type Client } from "@/lib/agenda/clients";
import { appointmentMessage, comeBackMessage, reminderMessage } from "@/lib/agenda/messages";
import { HOLDS_SLOT, type GroupedAppointment } from "@/lib/agenda/types";

const TODAY = "2027-02-10";

const client = (extra: Partial<Client> = {}): Client => ({
  client_key: "584120000001", latest_group_id: "g1", client_name: "Ana Pérez", client_phone: "584120000001",
  visits: 1, no_shows: 0, last_visit: "2027-02-01", next_visit: null, spent_usd: 10, owed_usd: 0, note: null, ...extra,
});

const appointment = (extra: Partial<GroupedAppointment> = {}): GroupedAppointment => ({
  id: "a1", group_id: "g1", worker_id: "w1", day: "2027-02-11", starts: 570, ends: 660, client_name: "Ana Pérez", client_phone: "584120000001",
  status: "confirmed", visit_id: null, reminded_at: null,
  items: [{ id: "i1", appointment_id: "a1", service_id: "s1", line_id: "l1", name: "Manicure", minutes: 90, price_usd: 10, quantity: 1 }], ...extra,
});

const nameOf = (id: string) => ({ w1: "Bea", w2: "Carla" })[id] ?? "—";

describe("clientas que llevan más de un mes sin venir", () => {
  it("cuenta después de 30 días completos", () => {
    assert.equal(isAway(client({ last_visit: "2027-01-11" }), TODAY), false);
    assert.equal(isAway(client({ last_visit: "2027-01-10" }), TODAY), true);
  });
  it("no incluye a quien ya tiene otra cita ni a quien nunca ha venido", () => {
    assert.equal(isAway(client({ last_visit: "2026-12-01", next_visit: "2027-02-12" }), TODAY), false);
    assert.equal(isAway(client({ last_visit: null }), TODAY), false);
  });
  it("muestra primero a quien lleva más tiempo", () => {
    const rows = [client({ client_key: "a", last_visit: "2027-01-05" }), client({ client_key: "b", last_visit: "2026-12-05" }), client({ client_key: "c" })];
    assert.deepEqual(filterClients(rows, "away", "", TODAY).map((c) => c.client_key), ["b", "a"]);
  });
});

describe("búsqueda de clientas", () => {
  const rows = [client(), client({ client_key: "x", client_name: "Bea Gómez", client_phone: null, no_shows: 2 })];
  const found = (search: string) => filterClients(rows, "all", search, TODAY).map((c) => c.client_name);
  it("ignora acentos y mayúsculas", () => assert.deepEqual(found("PEREZ"), ["Ana Pérez"]));
  it("encuentra el teléfono como se escribe en Venezuela", () => assert.deepEqual(found("0412 000"), ["Ana Pérez"]));
  it("no toma por teléfono un número dentro de un nombre", () => assert.deepEqual(found("Carla 1"), []));
  it("filtra a quienes han faltado", () => assert.deepEqual(filterClients(rows, "missed", "", TODAY).map((c) => c.client_name), ["Bea Gómez"]));
});

describe("recordatorios", () => {
  it("solo incluye citas confirmadas y junta a las dos personas de una visita", () => {
    const list = remindersOf([appointment(), appointment({ id: "a2", worker_id: "w2" }), appointment({ id: "a3", group_id: "g2", status: "pending" }), appointment({ id: "a4", group_id: "g3", status: "no_show" })], nameOf);
    assert.equal(list.length, 1);
    assert.equal(list[0].worker_name, "Bea y Carla");
    assert.equal(list[0].items.length, 2);
  });
  it("queda avisada si cualquiera de las dos partes lo está", () => {
    assert.equal(remindersOf([appointment(), appointment({ id: "a2", worker_id: "w2", reminded_at: "2027-02-10T12:00:00Z" })], nameOf)[0].reminded, true);
  });
  it("dice mañana, hoy o la fecha según el día", () => {
    assert.match(reminderMessage(appointment(), "Bea", TODAY), /\*Mañana, jueves, 11 de febrero, 9:30/);
    assert.match(reminderMessage(appointment({ day: TODAY }), "Bea", TODAY), /\*Hoy, miércoles, 10 de febrero/);
    assert.match(reminderMessage(appointment({ day: "2027-02-13" }), "Bea", TODAY), /\*El sábado, 13 de febrero/);
  });
  it("no menciona el precio", () => assert.doesNotMatch(reminderMessage(appointment(), "Bea", TODAY), /\$/));
});

describe("clienta que no asistió", () => {
  it("libera su hora", () => assert.equal(HOLDS_SLOT.includes("no_show"), false));
  it("recibe una invitación a reagendar, no una confirmación", () => {
    const message = appointmentMessage(appointment({ status: "no_show" }), "Bea");
    assert.match(message, /no pudiste venir/);
    assert.doesNotMatch(message, /confirmada/);
  });
});

it("la invitación a volver lleva a la página pública de reservas", () => assert.match(comeBackMessage("Ana Pérez"), /^Hola, Ana\..*\n\n.*https:\/\/peque-store\.vercel\.app\/citas$/s));
