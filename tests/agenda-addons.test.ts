import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { manualSchema } from "@/lib/agenda/booking";
import { totalUsd } from "@/lib/agenda/messages";
import { lacksMain, toItems } from "@/lib/agenda/services";

const NAILS_ID = "11111111-1111-4111-8111-111111111111";
const service = (id: string, price_usd: number, extra = {}) => ({ id, name: id, category: "Manos", price_usd, is_addon: false, per_unit: false, worker_ids: ["ana"], ...extra });
const manicure = service("Manicure", 14);
const design = service("Diseño", 3, { is_addon: true });
const nails = service("Uñas", 1, { is_addon: true, per_unit: true });

describe("servicios adicionales", () => {
  it("multiplica el precio por la cantidad en los que se cobran por unidad", () => {
    const items = toItems([manicure, nails], { [nails.id]: 3 });
    assert.deepEqual(items.map((i) => [i.name, i.price_usd]), [["Manicure", 14], ["Uñas ×3", 3]]);
    assert.equal(totalUsd(items), 17);
  });
  it("cuenta una unidad si no se indicó cantidad", () => {
    assert.deepEqual(toItems([nails], {}).map((i) => [i.name, i.price_usd]), [["Uñas", 1]]);
  });
  it("ignora la cantidad en los que no se cobran por unidad", () => {
    assert.equal(toItems([design], { [design.id]: 5 })[0].price_usd, 3);
  });
  it("exige un servicio principal cuando hay alguno disponible", () => {
    const offer = [manicure, design, nails];
    assert.equal(lacksMain([design, nails], offer), true);
    assert.equal(lacksMain([manicure, nails], offer), false);
    assert.equal(lacksMain([design], [design, nails]), false);
  });
  it("rechaza cantidades fuera de 1 a 20 o con decimales", () => {
    const parse = (quantity: number) => manualSchema.safeParse({ workerId: null, serviceIds: [NAILS_ID], quantities: { [NAILS_ID]: quantity }, day: "2026-12-28", starts: 480, name: "Clienta", phone: "" }).success;
    assert.deepEqual([1, 20, 0, 21, 1.5].map(parse), [true, true, false, false, false]);
  });
});
