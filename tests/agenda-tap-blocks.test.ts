import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { freeBlocks } from "@/lib/agenda/slots";
import type { Shift } from "@/lib/agenda/types";

const shifts: Shift[] = [[480, 570], [570, 660], [600, 690], [660, 750]];

describe("bloques libres que se pueden tocar", () => {
  it("cada bloque llega hasta que empieza el siguiente, para que no se tapen", () => {
    assert.deepEqual(freeBlocks(shifts, []), [{ start: 480, until: 570 }, { start: 570, until: 600 }, { start: 600, until: 660 }, { start: 660, until: 750 }]);
  });
  it("no ofrece los bloques que se cruzan con una cita", () => {
    assert.deepEqual(freeBlocks(shifts, [{ starts: 600, ends: 690 }]), [{ start: 480, until: 570 }]);
  });
  it("una cita que termina justo al empezar el bloque no lo ocupa", () => {
    assert.deepEqual(freeBlocks([[570, 660]], [{ starts: 480, ends: 570 }]), [{ start: 570, until: 660 }]);
  });
});
