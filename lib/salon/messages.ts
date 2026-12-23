import { firstName } from "@/lib/agenda/messages";
import { addDays, dayMonth, shortDay, weekDays } from "./dates";
import { cents, formatMoney, formatUsd, sum } from "./money";
import { METHODS, type ClosedPayrollRow, type PayrollLine, type PayrollRow } from "./types";

type Period = { week: string; today: string };

const periodLabel = ({ week, today }: Period) => {
  const sunday = addDays(week, 6);
  return today < sunday ? `Del ${dayMonth(week)} al ${dayMonth(today)} (hasta hoy)` : `Semana del ${dayMonth(week)} al ${dayMonth(sunday)}`;
};

// Rounding the running total, not each day, keeps the days adding up to the commission paid.
const earnedByDay = ({ days, pct }: PayrollLine) => {
  const upTo = (count: number) => cents((sum(days.slice(0, count)) * pct) / 100);
  return days.map((_, i) => cents(upTo(i + 1) - upTo(i)));
};

export function payrollMessage(row: PayrollRow | ClosedPayrollRow, period: Period): string {
  const worked = row.detail.filter((line) => line.total > 0).map((line) => ({ ...line, earned: earnedByDay(line) }));
  const daily = weekDays(period.week).flatMap((day, i) => {
    const services = worked.filter((line) => line.days[i] > 0).map((line) => `${line.label} ${formatUsd(line.earned[i])}`);
    return services.length > 0 ? [`${shortDay(day)}: ${services.join(" + ")}`] : [];
  });

  return [
    `Hola, ${firstName(row.worker_name)}. Este es tu resumen en *Peque Nails*.`,
    periodLabel(period),
    "",
    "*Tu ganancia por día*",
    ...(daily.length > 0 ? daily : ["Sin servicios registrados."]),
    "",
    "*Resumen*",
    ...worked.map((line) => `${line.label}: ${formatUsd(line.commission)}`),
    ...(row.advances_usd > 0 ? [`Vales: ${formatUsd(-row.advances_usd)}`] : []),
    ...(row.carry_usd < 0 ? [`Saldo anterior: ${formatUsd(row.carry_usd)}`] : []),
    `*Total a cobrar: ${formatUsd(Math.max(0, row.net_usd))}*`,
    ...(row.net_usd < 0 ? [`Quedan ${formatUsd(-row.net_usd)} por descontar la próxima semana.`] : []),
    ...("paid_amount" in row && row.paid_amount > 0
      ? ["", `Pago registrado: ${METHODS[row.pay_method].label}, ${formatMoney(row.paid_amount, METHODS[row.pay_method].currency)} (${dayMonth(row.paid_on)})`]
      : []),
  ].join("\n");
}
