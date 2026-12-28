import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET } from "@/app/api/cron/recordatorios/route";
import { remindersNotice } from "@/lib/push/message";

const DAY = "2026-12-29";
const reminder = (client_name: string, starts: number, extra: { client_phone?: string | null; reminded?: boolean } = {}) => ({ client_name, starts, client_phone: "584120000001", reminded: false, ...extra });

describe("aviso de las citas de mañana", () => {
  it("cuenta y nombra solo a las que faltan por recordar", () => {
    const notice = remindersNotice(DAY, [reminder("Clienta Uno", 480), reminder("Clienta Dos", 570, { reminded: true }), reminder("Clienta Tres", 840)])!;
    assert.equal(notice.title, "Mañana: 2 citas por recordar 💅");
    assert.equal(notice.body, "Clienta Uno 8:00 am · Clienta Tres 2:00 pm");
  });
  it("abre los recordatorios de ese día aunque se toque al día siguiente", () => {
    const notice = remindersNotice(DAY, [reminder("Clienta Uno", 480)])!;
    assert.equal(notice.title, "Mañana: 1 cita por recordar 💅");
    assert.equal(notice.url, "/admin/salon/agenda/recordatorios?dia=2026-12-29");
    assert.equal(notice.tag, "recordatorios-2026-12-29");
  });
  it("resume la lista cuando son muchas", () => {
    const many = Array.from({ length: 6 }, (_, i) => reminder(`Clienta ${i + 1}`, 480 + i * 60));
    assert.match(remindersNotice(DAY, many)!.body, /^Clienta 1 8:00 am · .* · Clienta 4 11:00 am y 2 más$/);
  });
  it("dice cuántas no tienen WhatsApp", () => {
    const body = (count: number) => remindersNotice(DAY, [reminder("Clienta Uno", 480), ...Array.from({ length: count }, () => reminder("Clienta Dos", 570, { client_phone: null }))])!.body.split("\n")[1];
    assert.equal(body(1), "1 no tiene WhatsApp anotado.");
    assert.equal(body(2), "2 no tienen WhatsApp anotado.");
    assert.equal(body(0), undefined);
  });
  it("no avisa si no hay citas o ya todas están avisadas", () => {
    assert.equal(remindersNotice(DAY, []), null);
    assert.equal(remindersNotice(DAY, [reminder("Clienta Uno", 480, { reminded: true })]), null);
  });
});

describe("ruta del aviso diario", () => {
  const call = (authorization?: string) => GET(new Request("https://example.test/api/cron/recordatorios", { headers: authorization ? { authorization } : {} }));
  it("rechaza a quien no trae la clave", async () => {
    process.env.CRON_SECRET = "clave-de-prueba";
    assert.equal((await call()).status, 401);
    assert.equal((await call("Bearer otra-clave")).status, 401);
    assert.equal((await call("clave-de-prueba")).status, 401);
  });
  it("sin clave configurada no responde a nadie", async () => {
    delete process.env.CRON_SECRET;
    assert.equal((await call("Bearer undefined")).status, 401);
    assert.equal((await call("Bearer ")).status, 401);
  });
});
