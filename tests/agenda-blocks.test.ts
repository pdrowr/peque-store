import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blocksLabel, blockShifts, startsOf, workersByStart } from "@/lib/agenda/slots";

const WEDNESDAY = "2026-12-23";
const h = (hours: number, minutes = 0) => hours * 60 + minutes;
const config = { blocks: [h(8), h(9, 30), h(10), h(11), h(12, 30), h(14), h(16), h(17, 30)], visit_minutes: 90 };

const free = (own: Record<string, number[]>, busy: { worker_id: string; starts: number; ends: number }[] = [], earliest = 0) =>
  workersByStart({
    day: WEDNESDAY,
    workerIds: Object.keys(own),
    hours: Object.entries(own).map(([worker_id, blocks]) => ({ worker_id, weekday: 3, shifts: blockShifts(blocks, config) })),
    exceptions: [],
    busy: busy.map((b) => ({ ...b, day: WEDNESDAY })),
    minutes: config.visit_minutes,
    earliest,
  });

describe("bloques de horario", () => {
  it("ofrece exactamente los bloques de la persona, sin horas intermedias", () => {
    assert.deepEqual([...free({ ana: config.blocks }).keys()], config.blocks);
    assert.deepEqual([...free({ ana: [h(8), h(14)] }).keys()], [h(8), h(14)]);
    assert.equal(free({ ana: [] }).size, 0);
  });
  it("una cita de 9:30 quita las 10:00 y deja libres las 8:00 y las 11:00", () => {
    const starts = [...free({ ana: config.blocks }, [{ worker_id: "ana", starts: h(9, 30), ends: h(11) }]).keys()];
    assert.deepEqual(starts, [h(8), h(11), h(12, 30), h(14), h(16), h(17, 30)]);
  });
  it("una cita de 10:00 quita las 9:30 y las 11:00", () => {
    const starts = [...free({ ana: config.blocks }, [{ worker_id: "ana", starts: h(10), ends: h(11, 30) }]).keys()];
    assert.deepEqual(starts, [h(8), h(12, 30), h(14), h(16), h(17, 30)]);
  });
  it("cada persona tiene sus propios bloques y una cita no afecta a las demás", () => {
    const slots = free({ ana: [h(8), h(9, 30)], bea: [h(8), h(10)] }, [{ worker_id: "ana", starts: h(8), ends: h(9, 30) }]);
    assert.deepEqual([...slots], [[h(8), ["bea"]], [h(9, 30), ["ana"]], [h(10), ["bea"]]]);
  });
  it("respeta la anticipación", () => {
    assert.deepEqual([...free({ ana: config.blocks }, [], h(15)).keys()], [h(16), h(17, 30)]);
  });
  it("un bloque que el salón quitó deja de ofrecerse aunque la persona lo tuviera", () => {
    assert.deepEqual(startsOf(blockShifts([h(8), h(13)], config)), [h(8)]);
  });
  it("describe los bloques del día", () => {
    assert.equal(blocksLabel([h(8), h(9, 30)]), "8:00 am, 9:30 am");
    assert.equal(blocksLabel([]), "No atiende");
  });
});
