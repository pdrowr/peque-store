import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blockShifts, freeBlocks, shiftsFor, workersByStart } from "@/lib/agenda/slots";
import { formatDurationRange } from "@/lib/agenda/time";
import { durationRange } from "@/lib/agenda/visit";

const DAY = "2026-12-23";
const config = { blocks: [480, 570, 600, 660, 750, 840, 960, 1050], visit_minutes: 90 };
const minutesBy = { ana: 120, bea: 90 };
const hours = ["ana", "bea"].map((worker_id) => ({ worker_id, weekday: 3, shifts: blockShifts(config.blocks, config) }));
const schedule = { hours, exceptions: [], minutesBy };
const starts = (workerId: string, busy: { starts: number; ends: number }[]) =>
  [...workersByStart({ ...schedule, day: DAY, workerIds: [workerId], busy: busy.map((b) => ({ ...b, worker_id: workerId, day: DAY })), minutes: 90, earliest: 0 }).keys()];

describe("duración de las citas por persona", () => {
  it("una cita de dos horas a las 8:00 quita las 9:30 y deja las 10:00", () => assert.deepEqual(starts("ana", [{ starts: 480, ends: 600 }]), [600, 660, 750, 840, 960, 1050]));
  it("no ofrece una hora cuando la cita larga chocaría con la siguiente", () => {
    assert.equal(starts("ana", [{ starts: 750, ends: 870 }]).includes(660), false);
    assert.equal(starts("bea", [{ starts: 750, ends: 840 }]).includes(660), true);
  });
  it("también aplica en un día especial de todo el salón", () => {
    const exceptions = [{ id: "e", day: DAY, worker_id: null, shifts: blockShifts([480], config) }];
    assert.deepEqual(shiftsFor("ana", DAY, { ...schedule, exceptions }), [[480, 600]]);
    assert.deepEqual(shiftsFor("bea", DAY, { ...schedule, exceptions }), [[480, 570]]);
  });
  it("el calendario oculta los bloques que la cita larga ocupa", () => {
    const free = freeBlocks(shiftsFor("ana", DAY, schedule), [{ starts: 960, ends: 1080 }]).map((b) => b.start);
    assert.equal(free.includes(1050), false);
    assert.equal(free.includes(840), true);
  });
  it("muestra la duración de quien atiende, o el rango si aún no se sabe quién", () => {
    assert.equal(formatDurationRange(durationRange([["ana"]], minutesBy)), "2 h");
    assert.equal(formatDurationRange(durationRange([["ana", "bea"]], minutesBy)), "1 h 30 min a 2 h");
    assert.equal(formatDurationRange(durationRange([["ana"], ["bea"]], minutesBy)), "2 h");
  });
});
