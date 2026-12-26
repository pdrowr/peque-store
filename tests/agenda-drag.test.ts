import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planDrop } from "@/lib/agenda/drag";
import type { GroupedAppointment, Service } from "@/lib/agenda/types";
import type { Line, Worker } from "@/lib/salon/types";

const DAY = "2026-12-23";
const worker = (id: string, name: string): Worker => ({ id, name, is_owner: false, active: true, sort_order: 0 });
const [ana, bea, carla] = [worker("ana", "Ana"), worker("bea", "Bea"), worker("carla", "Carla")];
const lines = [["m-ana", "ana"], ["m-bea", "bea"], ["p-carla", "carla"], ["p-bea", "bea"]].map(([id, worker_id]): Line => ({ id, worker_id, label: id, commission_pct: 40, active: true, sort_order: 0 }));
const service = (id: string, category: string, line_ids: string[]): Service => ({ id, name: id, category, minutes: 90, price_usd: 10, active: true, is_addon: false, per_unit: false, line_ids });
const services = [service("manos", "Manos", ["m-ana", "m-bea"]), service("pies", "Pies", ["p-carla", "p-bea"])];
const visit = (id: string, worker_id: string, starts: number, ends: number, service_id = "manos", extra: Partial<GroupedAppointment> = {}): GroupedAppointment => ({
  id, group_id: id, worker_id, day: DAY, starts, ends, client_name: `Clienta ${id}`, client_phone: null, status: "confirmed", visit_id: null,
  items: [{ id, appointment_id: id, service_id, line_id: "l", name: service_id, minutes: 90, quantity: 1, price_usd: 10 }], ...extra,
});
const hours = ["ana", "bea", "carla"].map((worker_id) => ({ worker_id, weekday: 3, shifts: [480, 600, 660, 840].map((s): [number, number] => [s, s + 90]) }));
const schedule = { hours, exceptions: [], minutesBy: { ana: 90, bea: 120, carla: 90 } };
const drop = (appointment: GroupedAppointment, to: Worker, wanted: number, others: GroupedAppointment[] = [], partner: GroupedAppointment | null = null) =>
  planDrop({ appointment, partner, others, worker: to, wanted, workers: [ana, bea, carla], services, lines, schedule, feetWorkerId: "carla" });

describe("arrastrar una cita en el calendario", () => {
  const cita = visit("1", "ana", 480, 570);
  it("cae en el bloque más cercano y toma la duración de quien la recibe", () => {
    assert.deepEqual(drop(cita, bea, 612), { workerId: "bea", starts: 600, ends: 720, problem: null, unchanged: false });
  });
  it("soltarla donde estaba no cambia nada", () => assert.equal(drop(cita, ana, 490).unchanged, true));
  it("no deja cruzarla con otra cita, contando la duración nueva", () => {
    assert.match(drop(cita, bea, 480, [visit("2", "bea", 570, 690)]).problem!, /Bea se cruza con la cita de Clienta 2/);
    assert.equal(drop(cita, ana, 600, [visit("2", "bea", 600, 720)]).problem, null);
  });
  it("no deja pasarla a quien no hace sus servicios", () => assert.match(drop(cita, carla, 600).problem!, /Carla no hace todos los servicios/));
  it("los pies de la persona por defecto sí pueden cruzarse", () => {
    assert.equal(drop(visit("3", "bea", 480, 600, "pies"), carla, 600, [visit("2", "carla", 600, 690, "pies")]).problem, null);
  });
  it("en una cita de dos personas revisa también a la otra", () => {
    const partner = visit("p", "bea", 480, 600, "pies", { group_id: "1" });
    assert.match(drop(cita, ana, 840, [visit("2", "bea", 840, 960)], partner).problem!, /Bea se cruza/);
    assert.match(drop(cita, bea, 480, [], partner).problem!, /ya atiende la otra parte/);
    assert.equal(drop(cita, ana, 840, [], partner).problem, null);
  });
});
