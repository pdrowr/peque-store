import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { requestSchema } from "@/lib/agenda/booking";

const id = "11111111-1111-4111-8111-111111111111";
const request = { workerId: id, serviceIds: [id], day: "2026-12-28", starts: 480, name: "Ana", phone: "0412 000 0000" };

describe("WhatsApp en la reserva de la clienta", () => {
  it("acepta la solicitud con un número válido", () => assert.equal(requestSchema.safeParse(request).success, true));
  it("rechaza la solicitud sin número", () => assert.equal(requestSchema.safeParse({ ...request, phone: "" }).success, false));
  it("rechaza un número incompleto", () => assert.equal(requestSchema.safeParse({ ...request, phone: "0412" }).success, false));
});
