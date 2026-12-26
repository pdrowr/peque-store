import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestNotice } from "@/lib/push/message";
import { sendToDevices } from "@/lib/push/send";

describe("aviso de una solicitud de cita", () => {
  const notice = requestNotice({ id: "abc", name: "Clienta Uno", day: "2026-12-28", starts: 570, workerNames: ["Ana", "Bea"] });
  it("dice quién, cuándo y con quién", () => assert.equal(notice.body, "Clienta Uno · lunes, 28 de diciembre, 9:30 am con Ana y Bea"));
  it("abre la cita en la agenda", () => assert.equal(notice.url, "/admin/salon/agenda?dia=2026-12-28&cita=abc"));
  it("sin claves configuradas no intenta enviar", async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    assert.equal(await sendToDevices({} as never, [{ endpoint: "https://127.0.0.1:1/x", p256dh: "x", auth: "y" }], notice), 0);
  });
});
