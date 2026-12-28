import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planDrop } from "@/lib/agenda/drag";
import type { GroupedAppointment } from "@/lib/agenda/types";
import { joinNames, wholeVisit } from "@/lib/agenda/visit";
import { halves } from "@/lib/salon/money";
import { feetPartners, splitFeet } from "@/lib/salon/splitFeet";

const line = (id: string, label: string, active = true) => ({ id, label, active });
const lines = [line("ana-m", "Manos"), line("ana-p", "Pies"), line("bea-p", "Pies"), line("carla-p", "Pies", false)];
const entry = (key: number, lineId: string, raw = "", method = "pago_movil") => ({ key, lineId, raw, method });
const amounts = (entries: { lineId: string; raw: string; method: string }[]) => entries.filter((e) => e.raw).map((e) => [e.lineId, e.raw, e.method]);

describe("pies entre dos personas en el Diario", () => {
  it("las mitades siempre suman el total", () => {
    assert.deepEqual(halves(12), [6, 6]);
    assert.deepEqual(halves(15.01), [7.51, 7.5]);
    assert.deepEqual(halves(0.29), [0.15, 0.14]);
  });
  it("divide el monto con la persona elegida y deja las manos igual", () => {
    const all = [entry(0, "ana-m", "14"), entry(1, "ana-p"), entry(2, "bea-p", "12,50")];
    assert.deepEqual(amounts(splitFeet(all, "bea-p", "ana-p")), [["ana-m", "14", "pago_movil"], ["ana-p", "6,25", "pago_movil"], ["bea-p", "6,25", "pago_movil"]]);
  });
  it("divide cada pago cuando se pagó con dos métodos", () => {
    const next = splitFeet([entry(0, "ana-p", "8"), entry(1, "ana-p", "4", "efectivo_usd"), entry(2, "bea-p")], "ana-p", "bea-p");
    assert.deepEqual(amounts(next), [["ana-p", "4", "pago_movil"], ["ana-p", "2", "efectivo_usd"], ["bea-p", "4", "pago_movil"], ["bea-p", "2", "efectivo_usd"]]);
    assert.equal(new Set(next.map((e) => e.key)).size, next.length);
  });
  it("solo se ofrece en pies con monto, a personas activas y si no está dividido", () => {
    const offered = (all: ReturnType<typeof entry>[], id: string) => feetPartners(all, lines, id).map((l) => l.id);
    assert.deepEqual(offered([entry(0, "ana-p", "12"), entry(1, "bea-p")], "ana-p"), ["bea-p"]);
    assert.deepEqual(offered([entry(0, "ana-p"), entry(1, "bea-p")], "ana-p"), []);
    assert.deepEqual(offered([entry(0, "ana-m", "12")], "ana-m"), []);
    assert.deepEqual(offered([entry(0, "ana-p", "6"), entry(1, "bea-p", "6")], "ana-p"), []);
    assert.deepEqual(offered([entry(0, "ana-p", "abc")], "ana-p"), []);
  });
});

describe("pies entre dos personas en la agenda", () => {
  const part = (id: string, worker_id: string, service_id: string, price_usd: number, is_split = false): GroupedAppointment => ({
    id, group_id: "g", worker_id, day: "2026-12-23", starts: 480, ends: 570, client_name: "Clienta", client_phone: null, status: "confirmed", visit_id: null,
    items: [{ id, appointment_id: id, service_id, line_id: id, name: service_id, minutes: 90, quantity: 1, price_usd, is_split }],
  });
  const parts = [part("1", "Ana", "Manicure", 14), part("2", "Carla", "Pedicure", 6.01, true), part("3", "Bea", "Pedicure", 6, true)];

  it("la clienta ve un solo servicio con el precio completo", () => {
    const visit = wholeVisit(parts, (id) => id);
    assert.deepEqual(visit.appointment.items.map((i) => [i.name, i.price_usd]), [["Manicure (Ana)", 14], ["Pedicure (Carla y Bea)", 12.01]]);
    assert.equal(visit.workerName, "Ana, Carla y Bea");
    assert.equal(joinNames(["Ana", "Bea"]), "Ana y Bea");
  });
  it("al arrastrarla revisa a todas las demás", () => {
    const worker = { id: "Ana", name: "Ana", is_owner: false, active: true, sort_order: 0 };
    const hours = ["Ana", "Carla", "Bea"].map((worker_id) => ({ worker_id, weekday: 3, shifts: (worker_id === "Bea" ? [480] : [480, 600]).map((s): [number, number] => [s, s + 90]) }));
    const query = { appointment: parts[0], others: [], worker, wanted: 600, workers: [worker], services: [], lines: [], schedule: { hours, exceptions: [] }, feetWorkerId: null };
    assert.match(planDrop({ ...query, partner: parts.slice(1) }).problem!, /no tiene el bloque/);
    assert.equal(planDrop({ ...query, partner: [parts[1]] }).problem, null);
  });
});
