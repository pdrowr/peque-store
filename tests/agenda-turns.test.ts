import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { workersByStart } from "@/lib/agenda/slots";
import { handsWorkers, shortClock, turnDay, wrapTimes } from "@/lib/agenda/turns";
import type { Shift } from "@/lib/agenda/types";

const service = (category: string, worker_ids: string[], is_addon = false) => ({ category, worker_ids, is_addon });
const day = "2026-12-28";
const shifts: Shift[] = [[480, 570], [600, 690]];

describe("turnos de manos para la imagen", () => {
  it("solo cuenta a quienes hacen servicios principales de manos", () => {
    assert.deepEqual(handsWorkers([service("Manos", ["ana", "bea"]), service("Pies", ["carla"]), service("Manos", ["carla"], true), service("Manos", ["bea"])]), ["ana", "bea"]);
  });
  it("incluye la hora si al menos una persona está libre", () => {
    const hours = ["ana", "bea"].map((worker_id) => ({ worker_id, weekday: 1, shifts }));
    const busy = [{ worker_id: "ana", day, starts: 480, ends: 570 }, ...["ana", "bea"].map((worker_id) => ({ worker_id, day, starts: 600, ends: 690 }))];
    assert.deepEqual([...workersByStart({ hours, exceptions: [], day, workerIds: ["ana", "bea"], busy, minutes: 90, earliest: 0 }).keys()], [480]);
  });
  it("escribe horas y días como en las historias", () => {
    assert.deepEqual([480, 570, 720, 750, 1050].map(shortClock), ["8am", "9:30am", "12pm", "12:30pm", "5:30pm"]);
    assert.equal(turnDay("2026-12-26"), "Sábado 26/12");
    assert.equal(turnDay("2027-01-03"), "Domingo 3/1");
  });
  it("parte las horas en líneas que caben", () => {
    assert.deepEqual(wrapTimes(["8am", "10am", "2pm"], "-", (line) => line.length <= 8), ["8am-10am", "2pm"]);
    assert.deepEqual(wrapTimes([], "-", () => true), []);
  });
});
