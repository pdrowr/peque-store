import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clientName } from "@/lib/agenda/booking";
import { isOtherClient } from "@/lib/agenda/messages";

describe("cambiar el nombre de una clienta", () => {
  it("quita los espacios de los extremos", () => assert.equal(clientName.parse("  Ana Pérez "), "Ana Pérez"));
  it("no acepta un nombre vacío", () => assert.equal(clientName.safeParse("   ").success, false));
  it("ofrece unir fichas cuando ya hay otra clienta con ese nombre", () => assert.equal(isOtherClient("Ya hay una clienta llamada Ana. ¿Es la misma clienta?"), true));
});
