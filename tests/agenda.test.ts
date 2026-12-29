import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appointmentMessage, formatPhone, normalizePhone, requestMessage, whatsappLink } from "@/lib/agenda/messages";
import { freeStarts, leastBusy, shiftsError, shiftsFor, workersByStart } from "@/lib/agenda/slots";
import { earliestStart, formatClock, formatDuration, minutesNow, toClock, toMinutes, weekdayOf } from "@/lib/agenda/time";
import type { Appointment, Exception, WorkerHours } from "@/lib/agenda/types";

const WEDNESDAY = "2026-12-23";
const THURSDAY = "2026-12-24";
const h = (hours: number, minutes = 0) => hours * 60 + minutes;

const hours: WorkerHours[] = [
  { worker_id: "ana", weekday: 3, shifts: [[h(9), h(12)], [h(14), h(19)]] },
  { worker_id: "bea", weekday: 3, shifts: [[h(10), h(13)]] },
];
const exception = (extra: Partial<Exception>): Exception => ({ id: "x", day: WEDNESDAY, worker_id: null, shifts: [], ...extra });

describe("horario de cada persona", () => {
  it("cada una tiene sus propios turnos y sin turnos no atiende", () => {
    assert.deepEqual(shiftsFor("ana", WEDNESDAY, { hours, exceptions: [] }), [[h(9), h(12)], [h(14), h(19)]]);
    assert.deepEqual(shiftsFor("bea", WEDNESDAY, { hours, exceptions: [] }), [[h(10), h(13)]]);
    assert.deepEqual(shiftsFor("ana", THURSDAY, { hours, exceptions: [] }), []);
  });
  it("el cierre del salón aplica a todas, salvo a quien tiene un horario especial ese día", () => {
    const exceptions = [exception({}), exception({ worker_id: "bea", shifts: [[h(15), h(17)]] })];
    assert.deepEqual(shiftsFor("ana", WEDNESDAY, { hours, exceptions }), []);
    assert.deepEqual(shiftsFor("bea", WEDNESDAY, { hours, exceptions }), [[h(15), h(17)]]);
  });
  it("un horario especial solo cambia a esa persona y ese día", () => {
    const exceptions = [exception({ worker_id: "ana", shifts: [[h(8), h(10)]] })];
    assert.deepEqual(shiftsFor("ana", WEDNESDAY, { hours, exceptions }), [[h(8), h(10)]]);
    assert.deepEqual(shiftsFor("bea", WEDNESDAY, { hours, exceptions }), [[h(10), h(13)]]);
    assert.deepEqual(shiftsFor("ana", "2026-12-30", { hours, exceptions }), [[h(9), h(12)], [h(14), h(19)]]);
  });
  it("rechaza turnos al revés o cruzados", () => {
    assert.match(shiftsError([[h(12), h(9)]])!, /terminar después/);
    assert.match(shiftsError([[h(14), h(18)], [h(9), h(15)]])!, /se cruzan/);
    assert.equal(shiftsError([[h(14), h(18)], [h(9), h(14)]]), null);
  });
});

describe("horas libres", () => {
  it("la cita completa cabe dentro de un turno, sin pasar por el descanso", () => {
    assert.deepEqual(freeStarts([[h(9), h(12)], [h(14), h(16)]], [], 105, 0), [h(9), h(9, 30), h(10), h(14)]);
  });
  it("no se cruza con otras citas, pero puede empezar justo cuando termina una", () => {
    assert.deepEqual(freeStarts([[h(9), h(12)]], [{ starts: h(10), ends: h(11) }], 60, 0), [h(9), h(11)]);
  });
  it("respeta la anticipación y un servicio más largo que el turno no cabe", () => {
    assert.deepEqual(freeStarts([[h(9), h(12)]], [], 60, h(10, 15)), [h(10, 30), h(11)]);
    assert.deepEqual(freeStarts([[h(9), h(10)]], [], 90, 0), []);
    assert.deepEqual(freeStarts([[h(9), h(10)]], [], 0, 0), []);
  });
  it("con cualquiera ofrece las horas de todas y asigna a la menos ocupada", () => {
    const busy = [{ worker_id: "ana", day: WEDNESDAY, starts: h(9), ends: h(10) }];
    const slots = workersByStart({ day: WEDNESDAY, workerIds: ["ana", "bea"], hours, exceptions: [], busy, minutes: 60, earliest: 0 });
    assert.deepEqual(slots.get(h(10)), ["ana", "bea"]);
    assert.deepEqual(slots.get(h(12)), ["bea"]);
    assert.equal(slots.has(h(9)), false);
    assert.equal(leastBusy(["ana", "bea"], WEDNESDAY, busy), "bea");
  });
});

describe("horas y fechas de la agenda", () => {
  it("convierte y muestra horas", () => {
    assert.equal(toMinutes("14:30"), h(14, 30));
    assert.equal(toMinutes("25:00"), null);
    assert.equal(toMinutes(""), null);
    assert.equal(toClock(h(9, 5)), "09:05");
    assert.deepEqual([0, h(9), h(12), h(15, 30)].map(formatClock), ["12:00 am", "9:00 am", "12:00 pm", "3:30 pm"]);
    assert.deepEqual([45, 60, 105].map(formatDuration), ["45 min", "1 h", "1 h 45 min"]);
    assert.deepEqual(["2026-12-21", WEDNESDAY, "2026-12-27"].map(weekdayOf), [1, 3, 7]);
  });
  it("la anticipación usa la hora de Caracas y cruza la medianoche", () => {
    const night = new Date("2026-12-24T03:00:00Z");
    assert.equal(minutesNow(night), h(23));
    assert.equal(earliestStart(WEDNESDAY, 2, night), h(25));
    assert.equal(earliestStart(THURSDAY, 2, night), h(1));
    assert.ok(earliestStart("2026-12-30", 2, night) < 0);
  });
});

describe("WhatsApp de la cita", () => {
  const appointment: Appointment = {
    id: "1", worker_id: "ana", day: WEDNESDAY, starts: h(15, 30), ends: h(17, 15), client_name: "Clienta de prueba", client_phone: "584120000000", status: "confirmed", visit_id: null,
    items: [
      { id: "1", appointment_id: "1", service_id: "s1", line_id: "m", name: "Semipermanente", minutes: 60, price_usd: 15 },
      { id: "2", appointment_id: "1", service_id: "s2", line_id: "p", name: "Pedicure", minutes: 45, price_usd: 12.5 },
    ],
  };
  it("entiende los formatos locales e internacionales y rechaza números incompletos", () => {
    for (const raw of ["0412 000 0000", "0412-0000000", "+58 412 000 0000", "4120000000", "58 4120000000"]) assert.equal(normalizePhone(raw), "584120000000");
    assert.equal(normalizePhone("+1 305 000 0000"), "13050000000");
    for (const raw of ["", "0412 000", "123456", "3050000000"]) assert.equal(normalizePhone(raw), null);
    assert.equal(formatPhone("584120000000"), "0412 000 0000");
  });
  it("la confirmación lleva día, hora, persona y total", () => {
    const text = appointmentMessage(appointment, "Ana");
    assert.match(text, /Hola, Clienta\./);
    assert.match(text, /miércoles.*23 de diciembre.*3:30 pm/i);
    assert.match(text, /Con Ana · 1 h 45 min/);
    assert.match(text, /Total: \$27,50/);
    assert.match(whatsappLink("584120000000", "a & b"), /^https:\/\/api\.whatsapp\.com\/send\?phone=584120000000&text=a%20%26%20b$/);
  });
  it("la clienta avisa al salón con sus datos y los de la cita", () => {
    const text = requestMessage(appointment, "Ana");
    assert.match(text, /soy Clienta de prueba/);
    assert.match(text, /miércoles.*23 de diciembre.*3:30 pm/i);
    assert.match(text, /Con Ana\nSemipermanente \+ Pedicure\nTotal: \$27,50/);
  });
  it("avisa distinto si se rechaza o se cancela", () => {
    assert.match(appointmentMessage({ ...appointment, status: "rejected" }, "Ana"), /No podemos atenderte/);
    assert.match(appointmentMessage({ ...appointment, status: "cancelled" }, "Ana"), /quedó cancelada/);
  });
});
