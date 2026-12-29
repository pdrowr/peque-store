import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeCash, computePayroll, lineTotals } from "@/lib/salon/calc";
import { owedByWorker, owedUsd, paidByMethod, productionByDay } from "@/lib/salon/calc";
import { addDays, isDay, lastWorkday, today, weekDays, weekStart } from "@/lib/salon/dates";
import { cents, formatUsd, formatVes, parseAmount, parseRate, toUsd } from "@/lib/salon/money";
import { fromUsd } from "@/lib/salon/money";
import { unsavedDayRate } from "@/lib/salon/data";
import { parseQuotes } from "@/lib/salon/rates";
import type { Charge, Day, Flow, Line, Visit, Worker } from "@/lib/salon/types";

const MONDAY = "2026-12-21";
const TUESDAY = "2026-12-22";

const worker = (id: string, extra: Partial<Worker> = {}): Worker => ({ id, name: id, is_owner: false, active: true, sort_order: 0, ...extra });
const line = (id: string, worker_id: string, extra: Partial<Line> = {}): Line => ({ id, worker_id, label: id, commission_pct: 40, active: true, sort_order: 0, ...extra });
const charge = (line_id: string, method: Charge["method"], amount: number): Charge => ({ id: `${line_id}-${method}-${amount}`, line_id, method, amount });
const visit = (day: string, ...salon_charges: Charge[]): Visit => ({ id: `${day}-${salon_charges.length}`, day, description: "Clienta", is_credit: false, settled_on: null, settled_method: null, settled_amount: null, salon_charges });

describe("fechas", () => {
  it("la semana empieza el lunes, también para el domingo", () => {
    assert.equal(weekStart(MONDAY), MONDAY);
    assert.equal(weekStart("2026-12-27"), MONDAY);
    assert.equal(weekStart("2026-12-28"), "2026-12-28");
  });
  it("cruza el cambio de año", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(weekDays("2026-12-28").at(-1), "2027-01-03");
  });
  it("usa la hora de Caracas, no UTC", () => {
    assert.equal(today(new Date("2026-12-23T03:30:00Z")), TUESDAY);
    assert.equal(today(new Date("2026-12-23T04:30:00Z")), "2026-12-23");
  });
  it("propone el sábado en semanas pasadas y el día de hoy en la actual", () => {
    assert.equal(lastWorkday(weekDays(MONDAY)), "2026-12-26");
    assert.equal(lastWorkday([MONDAY, TUESDAY]), TUESDAY);
  });
  it("rechaza fechas imposibles", () => {
    assert.equal(isDay("2026-02-30"), false);
    assert.equal(isDay("2026-02-28"), true);
    assert.equal(isDay(undefined), false);
  });
});

describe("montos escritos a mano", () => {
  const cases: [string, number | null][] = [
    ["15", 15], ["12.5", 12.5], ["12,5", 12.5], ["1.500", 1500], ["1.234,56", 1234.56],
    ["1.234.567", 1234567], ["9484.64", 9484.64], ["", null], ["abc", null], ["-5", null], ["1,2,3", null],
  ];
  for (const [raw, expected] of cases) {
    it(`"${raw}" → ${expected}`, () => assert.equal(parseAmount(raw), expected));
  }
  it("en la tasa un punto siempre es decimal", () => {
    assert.equal(parseRate("948.463"), 948.463);
    assert.equal(parseRate("1.015,2072"), 1015.2072);
  });
  it("entiende una tasa escrita en miles como 1.100", () => {
    assert.equal(parseRate("1.100"), 1100);
    assert.equal(parseRate("1.100,5"), 1100.5);
    assert.equal(parseRate("1015.2072"), 1015.2072);
  });
  it("formatea en estilo venezolano", () => {
    assert.equal(formatVes(1234.5), "Bs 1.234,50");
    assert.equal(formatUsd(-3), "−$3,00");
  });
  it("redondea medio centavo hacia arriba", () => {
    assert.equal(cents(1.005), 1.01);
    assert.equal(cents(10.7), 10.7);
  });
});

describe("tasas BCV", () => {
  it("toma solo la cotización oficial", () => {
    const quotes = [
      { moneda: "USD", fuente: "paralelo", promedio: 1082.49 },
      { moneda: "USD", fuente: "oficial", promedio: 948.4638 },
      { moneda: "EUR", fuente: "oficial", promedio: 1015.2071976 },
    ];
    assert.deepEqual(parseQuotes(quotes), { usd: 948.4638, eur: 1015.2072 });
  });
  it("descarta respuestas incompletas", () => {
    assert.equal(parseQuotes([{ moneda: "USD", fuente: "oficial", promedio: 948 }]), null);
    assert.equal(parseQuotes({ error: "x" }), null);
  });
  it("la tasa elegida cambia el equivalente en dólares", () => {
    assert.equal(cents(toUsd(10152.07, "pago_movil", 1015.2072)), 10);
    assert.equal(cents(toUsd(10152.07, "pago_movil", 948.4638)), 10.7);
    assert.equal(toUsd(10, "zelle", 948.4638), 10);
  });
});

describe("nómina", () => {
  const base = {
    week: MONDAY,
    workers: [worker("ana"), worker("bea")],
    lines: [line("ana-manos", "ana"), line("ana-pies", "ana"), line("bea-pies", "bea")],
    rates: { [MONDAY]: 1000, [TUESDAY]: 1250 },
    advances: [],
    carry: {},
  };

  it("suma $ y Bs con la tasa de cada día, saca 40% y descuenta vales", () => {
    const [ana, bea] = computePayroll({
      ...base,
      visits: [
        visit(MONDAY, charge("ana-manos", "efectivo_usd", 20), charge("ana-manos", "pago_movil", 10000), charge("bea-pies", "zelle", 15)),
        visit(TUESDAY, charge("ana-pies", "punto", 12500)),
      ],
      advances: [{ id: "v", day: TUESDAY, worker_id: "ana", note: null, method: "efectivo_bs", amount: 2500 }],
    });
    assert.deepEqual(ana.detail.map((d) => [d.label, d.days[0], d.days[1], d.total, d.commission]), [
      ["ana-manos", 30, 0, 30, 12],
      ["ana-pies", 0, 10, 10, 4],
    ]);
    assert.equal(ana.gross_usd, 40);
    assert.equal(ana.commission_usd, 16);
    assert.equal(ana.advances_usd, 2);
    assert.equal(ana.net_usd, 14);
    assert.equal(bea.net_usd, 6);
  });

  it("la dueña produce pero no genera pago", () => {
    const [owner] = computePayroll({ ...base, workers: [worker("duena", { is_owner: true })], lines: [line("d", "duena")], visits: [visit(MONDAY, charge("d", "zelle", 50))] });
    assert.equal(owner.gross_usd, 50);
    assert.equal(owner.net_usd, 0);
  });

  it("los vales mayores a la comisión quedan como saldo negativo y se arrastran", () => {
    const [ana] = computePayroll({ ...base, visits: [visit(MONDAY, charge("ana-manos", "zelle", 100))], carry: { ana: -15.5 } });
    assert.equal(ana.net_usd, 24.5);
    const [again] = computePayroll({ ...base, visits: [], advances: [{ id: "v", day: MONDAY, worker_id: "ana", note: null, method: "zelle", amount: 10 }] });
    assert.equal(again.net_usd, -10);
  });

  it("un saldo anterior positivo no se vuelve a pagar", () => {
    const [ana] = computePayroll({ ...base, visits: [], carry: { ana: 30 } });
    assert.equal(ana.net_usd, 0);
  });

  it("una empleada inactiva aparece solo si tuvo movimiento", () => {
    const workers = [worker("mabel", { active: false })];
    const lines = [line("mabel-pies", "mabel", { active: false })];
    assert.equal(computePayroll({ ...base, workers, lines, visits: [] }).length, 0);
    assert.equal(computePayroll({ ...base, workers, lines, visits: [visit(MONDAY, charge("mabel-pies", "zelle", 10))] })[0].net_usd, 4);
  });

  it("el total coincide con la suma de los días mostrados", () => {
    const visits = [MONDAY, TUESDAY].flatMap((d) => [visit(d, charge("ana-manos", "pago_movil", 3333.33)), visit(d, charge("ana-manos", "pago_movil", 3333.33))]);
    const [ana] = computePayroll({ ...base, visits });
    assert.equal(ana.detail[0].total, cents(ana.detail[0].days.reduce((a, b) => a + b, 0)));
  });

  it("falla de forma explícita si un día no tiene tasa", () => {
    assert.throws(() => lineTotals([visit("2026-12-23", charge("ana-manos", "punto", 10))], base.rates), /Falta la tasa/);
  });
});

describe("caja", () => {
  const flow = (day: string, kind: Flow["kind"], method: Flow["method"], currency: Flow["currency"], amount: number): Flow => ({ day, kind, method, currency, amount });
  const flows = [
    flow(MONDAY, "cobro", "efectivo_usd", "USD", 50),
    flow(MONDAY, "cobro", "zelle", "USD", 20),
    flow(MONDAY, "gasto", "efectivo_usd", "USD", -8),
    flow(TUESDAY, "vale", "efectivo_usd", "USD", -10),
    flow(TUESDAY, "cobro", "pago_movil", "VES", 9000),
    flow(TUESDAY, "cobro", "efectivo_bs", "VES", 1000),
  ];

  it("separa el total cobrado del efectivo esperado", () => {
    const [mon, tue] = computeCash([MONDAY, TUESDAY], flows, [], { usd: 5, ves: 0 });
    assert.deepEqual([mon.usd.income, mon.usd.outcome, mon.usd.expected], [70, 8, 47]);
    assert.equal(tue.usd.expected, 37);
    assert.deepEqual([tue.ves.income, tue.ves.expected], [10000, 1000]);
  });

  it("lo contado reemplaza lo esperado para el día siguiente", () => {
    const [mon, tue] = computeCash([MONDAY, TUESDAY], flows, [{ day: MONDAY, counted_usd: 45, counted_ves: null }], { usd: 5, ves: 0 });
    assert.equal(mon.usd.difference, -2);
    assert.equal(mon.ves.difference, null);
    assert.equal(tue.usd.expected, 35);
  });
});

describe("tasa de un día sin guardar", () => {
  const bcv = { usd: 947.4028, eur: 1011.4472 };
  const latest = (extra: Partial<Day>): Day => ({ day: TUESDAY, rate_kind: "EUR", rate: 1100, is_custom: true, bcv_usd: 948.4638, bcv_eur: 1015.2072, counted_usd: 50, counted_ves: null, ...extra });

  it("usa la personalizada aunque se haya configurado en un día posterior", () => {
    const rate = unsavedDayRate(MONDAY, bcv, latest({}));
    assert.deepEqual([rate?.rate, rate?.is_custom, rate?.bcv_usd, rate?.counted_usd], [1100, true, 947.4028, null]);
  });
  it("mantiene la personalizada si el BCV no responde", () => {
    assert.equal(unsavedDayRate(MONDAY, null, latest({}))?.rate, 1100);
  });
  it("sin personalizada usa el BCV del día en la moneda elegida", () => {
    assert.equal(unsavedDayRate(MONDAY, bcv, latest({ is_custom: false, rate: 1015.2072 }))?.rate, 1011.4472);
    assert.equal(unsavedDayRate(MONDAY, bcv, null)?.rate, 947.4028);
  });
  it("sin BCV ni personalizada propone la última guardada sin marcarla como personalizada", () => {
    const rate = unsavedDayRate(MONDAY, null, latest({ is_custom: false, rate: 1015.2072 }));
    assert.deepEqual([rate?.rate, rate?.is_custom, rate?.source], [1015.2072, false, "previous"]);
    assert.equal(unsavedDayRate(MONDAY, null, null), null);
  });
});

describe("clientas pendientes de pago", () => {
  const rates = { [MONDAY]: 1000, [TUESDAY]: 1100 };
  const lines = [line("ana-manos", "ana"), line("ana-pies", "ana"), line("bea-pies", "bea")];
  const owedVisit: Visit = { ...visit(TUESDAY, charge("ana-manos", "pago_movil", 11000), charge("ana-pies", "zelle", 5), charge("bea-pies", "punto", 2200)), is_credit: true };
  const paidVisit: Visit = { ...owedVisit, settled_on: TUESDAY, settled_method: "zelle", settled_amount: 17 };
  const normal = visit(MONDAY, charge("ana-manos", "pago_movil", 50000));

  it("suma la deuda en dólares a la tasa del servicio, sin contar lo pagado", () => {
    assert.equal(owedUsd([owedVisit, paidVisit, normal], rates), 17);
    assert.deepEqual(owedByWorker([owedVisit, paidVisit, normal], lines, rates), { ana: 15, bea: 2 });
  });
  it("la comisión cuenta en la semana del servicio aunque la clienta deba", () => {
    const [ana] = computePayroll({ week: MONDAY, workers: [worker("ana")], lines, visits: [owedVisit], advances: [], rates, carry: {} });
    assert.equal(ana.net_usd, 6);
  });
});

describe("precio escrito en dólares", () => {
  it("se convierte a bolívares con la tasa del día, redondeado a céntimos", () => {
    assert.equal(fromUsd(15, "pago_movil", 1100), 16500);
    assert.equal(fromUsd(15.5, "punto", 947.4028), 14684.74);
    assert.equal(fromUsd(12, "efectivo_bs", 1015.2072), 12182.49);
  });
  it("no cambia si se paga en dólares", () => {
    assert.equal(fromUsd(15.5, "zelle", 1100), 15.5);
    assert.equal(fromUsd(20, "efectivo_usd", 1100), 20);
  });
});

describe("producción por día", () => {
  const rates = { [MONDAY]: 1000, [TUESDAY]: 1100 };

  it("resume cada día por servicio, con el total en dólares y bolívares a la tasa de ese día", () => {
    const visits = [visit(MONDAY, charge("ana-manos", "pago_movil", 15000), charge("bea-pies", "zelle", 20)), visit(TUESDAY, charge("ana-manos", "punto", 11000))];
    const [mon, tue] = productionByDay([MONDAY, TUESDAY], visits, rates);
    assert.deepEqual(mon, { day: MONDAY, byLine: { "ana-manos": 15, "bea-pies": 20 }, usd: 35, ves: 35000, owed: 0 });
    assert.deepEqual([tue.usd, tue.ves], [10, 11000]);
  });
  it("incluye lo pendiente en el total y lo separa por día", () => {
    const owed: Visit = { ...visit(TUESDAY, charge("ana-manos", "pago_movil", 22000)), is_credit: true };
    const paid: Visit = { ...owed, settled_on: TUESDAY, settled_method: "zelle", settled_amount: 20 };
    const [mon, tue] = productionByDay([MONDAY, TUESDAY], [owed, paid], rates);
    assert.deepEqual([tue.usd, tue.owed, mon.owed], [40, 20, 0]);
  });
  it("un día sin clientas ni tasa queda en cero", () => {
    assert.deepEqual(productionByDay([MONDAY], [], {}), [{ day: MONDAY, byLine: {}, usd: 0, ves: 0, owed: 0 }]);
  });
});

describe("producción por método de pago", () => {
  const rates = { [MONDAY]: 1000 };
  const owed: Visit = { ...visit(MONDAY, charge("ana-manos", "pago_movil", 7000)), is_credit: true };

  it("separa cada método, también el efectivo en dólares del efectivo en bolívares", () => {
    const visits = [visit(MONDAY, charge("ana-manos", "pago_movil", 15000), charge("ana-pies", "efectivo_usd", 10)), visit(MONDAY, charge("bea-pies", "efectivo_bs", 5000), charge("bea-pies", "zelle", 8))];
    assert.deepEqual(paidByMethod(visits, rates), { pago_movil: 15, efectivo_bs: 5, efectivo_usd: 10, zelle: 8, punto: 0 });
  });
  it("no cuenta lo pendiente y, al cobrarse, usa el método con que se pagó", () => {
    assert.deepEqual(paidByMethod([owed], rates), { pago_movil: 0, efectivo_bs: 0, efectivo_usd: 0, zelle: 0, punto: 0 });
    const settled: Visit = { ...owed, settled_on: TUESDAY, settled_method: "efectivo_usd", settled_amount: 7 };
    assert.deepEqual(paidByMethod([settled], rates), { pago_movil: 0, efectivo_bs: 0, efectivo_usd: 7, zelle: 0, punto: 0 });
  });
});
