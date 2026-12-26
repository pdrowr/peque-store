import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requiredPhone } from "@/lib/agenda/booking";
import { isOtherClient } from "@/lib/agenda/messages";

describe("agregar el WhatsApp de una clienta", () => {
  it("guarda el número con el código del país", () => assert.equal(requiredPhone.parse("0412 000 0001"), "584120000001"));
  it("no acepta vacío ni números incompletos", () => {
    assert.equal(requiredPhone.safeParse("").success, false);
    assert.equal(requiredPhone.safeParse("0412 000").success, false);
  });
  it("solo ofrece unir fichas cuando el número es de otra clienta", () => {
    assert.equal(isOtherClient("Ese número ya es de Ana. ¿Es la misma clienta?"), true);
    assert.equal(isOtherClient("Revisa el número de WhatsApp."), false);
    assert.equal(isOtherClient(null), false);
  });
});
