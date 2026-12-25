import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { placeRows, wrapTimes } from "@/lib/agenda/turns";

const base = { content: 400, available: 1000, count: 3, gapScale: 1, position: 0.5 };

describe("separación y posición de los días en la imagen", () => {
  it("a más separación, más espacio entre días", () => {
    assert.equal(placeRows({ ...base, gapScale: 0 }).gap, 0);
    assert.ok(placeRows({ ...base, gapScale: 2 }).gap > placeRows(base).gap);
  });
  it("nunca se sale del espacio disponible", () => {
    for (const position of [0, 0.5, 1]) {
      const { gap, top } = placeRows({ ...base, gapScale: 10, position });
      assert.ok(top >= 0 && top + base.content + gap * 2 <= base.available);
    }
  });
  it("la posición mueve los días de arriba hacia abajo", () => {
    assert.equal(placeRows({ ...base, position: 0 }).top, 0);
    const { gap, top } = placeRows({ ...base, position: 1 });
    assert.equal(top + base.content + gap * 2, base.available);
  });
  it("avisa cuando se pide más separación de la que cabe", () => {
    assert.equal(placeRows({ ...base, gapScale: 1.5 }).gapLimited, false);
    assert.equal(placeRows({ ...base, gapScale: 10 }).gapLimited, true);
  });
  it("reparte las horas parejo para no dejar una sola en la última línea", () => {
    assert.deepEqual(wrapTimes(["1", "2", "3", "4", "5", "6"], "-", (line) => line.length <= 9), ["1-2-3", "4-5-6"]);
  });
  it("un solo día no tiene separación y sin espacio libre no se mueve", () => {
    assert.deepEqual(placeRows({ ...base, count: 1 }), { gap: 0, top: 300, gapLimited: false });
    assert.deepEqual(placeRows({ ...base, content: 1200 }), { gap: 0, top: 0, gapLimited: false });
  });
});
