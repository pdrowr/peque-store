import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { debtMessage, whatsappLink } from "@/lib/agenda/messages";
import { formatVes } from "@/lib/salon/money";

const debt = { clientName: "Ana Prueba", day: "2026-12-22", services: ["Manos", "Pies"], usd: 26, rate: 1100 };

describe("cobrar un pendiente por WhatsApp", () => {
  it("dice de qué visita es y cuánto debe, solo en bolívares", () => {
    const text = debtMessage(debt);
    assert.match(text, /^Hola, Ana\./);
    assert.match(text, /visita del martes, 22 de diciembre \(Manos \+ Pies\)/);
    assert.ok(text.includes(`*Total: ${formatVes(28600)}*`));
    assert.doesNotMatch(text, /\$|tasa/);
  });
  it("sin tasa configurada usa dólares para no enviar un mensaje sin monto", () => assert.match(debtMessage({ ...debt, rate: null }), /\*Total: \$26,00\*/));
  it("abre el chat de la clienta, o deja elegir el contacto si no hay número", () => {
    assert.match(whatsappLink("584120000000", "hola"), /^https:\/\/api\.whatsapp\.com\/send\?phone=584120000000&text=hola$/);
    assert.equal(whatsappLink(null, "hola"), "https://api.whatsapp.com/send?text=hola");
  });
});
