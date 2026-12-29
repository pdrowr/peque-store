import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { comeBackMessage, whatsappLink } from "@/lib/agenda/messages";

describe("emojis en los enlaces de WhatsApp", () => {
  it("evita wa.me, que cambia los emojis por el signo de carácter dañado", () => {
    assert.equal(new URL(whatsappLink("584120000000", "hola 💖")).host, "api.whatsapp.com");
  });
  it("el mensaje llega completo, con y sin número", () => {
    const text = comeBackMessage("Ana López");
    const withPhone = new URL(whatsappLink("584120000000", text)).searchParams;
    assert.equal(withPhone.get("text"), text);
    assert.equal(withPhone.get("phone"), "584120000000");
    const withoutPhone = new URL(whatsappLink(null, text)).searchParams;
    assert.equal(withoutPhone.get("text"), text);
    assert.equal(withoutPhone.has("phone"), false);
  });
});
