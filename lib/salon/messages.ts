import { firstName } from "@/lib/agenda/messages";
import { addDays, dayMonth, shortDay, weekDays } from "./dates";
import { formatMoney, formatUsd } from "./money";
import { METHODS, type ClosedPayrollRow, type PayrollRow } from "./types";

type Period = { week: string; today: string };

const periodLabel = ({ week, today }: Period) => {
  const sunday = addDays(week, 6);
  return today < sunday ? `Del ${dayMonth(week)} al ${dayMonth(today)} (hasta hoy)` : `Semana del ${dayMonth(week)} al ${dayMonth(sunday)}`;
};

export function payrollMessage(row: PayrollRow | ClosedPayrollRow, period: Period): string {
  const worked = row.detail.filter((line) => line.total > 0);
  const daily = weekDays(period.week).flatMap((day, i) => {
    const services = worked.filter((line) => line.days[i] > 0).map((line) => `${line.label} ${formatUsd(line.days[i])}`);
    return services.length > 0 ? [`${shortDay(day)}: ${services.join(" + ")}`] : [];
  });

  return [
    `Hola, ${firstName(row.worker_name)}. Este es tu resumen en *Peque Nails*.`,
    periodLabel(period),
    "",
    "*Tus servicios*",
    ...(daily.length > 0 ? daily : ["Sin servicios registrados."]),
    "",
    "*Tu ganancia*",
    ...worked.map((line) => `${line.label}: ${line.pct}% de ${formatUsd(line.total)} = ${formatUsd(line.commission)}`),
    ...(row.advances_usd > 0 ? [`Vales: ${formatUsd(-row.advances_usd)}`] : []),
    ...(row.carry_usd < 0 ? [`Saldo anterior: ${formatUsd(row.carry_usd)}`] : []),
    `*Total a cobrar: ${formatUsd(Math.max(0, row.net_usd))}*`,
    ...(row.net_usd < 0 ? [`Quedan ${formatUsd(-row.net_usd)} por descontar la próxima semana.`] : []),
    ...("paid_amount" in row && row.paid_amount > 0
      ? ["", `Pago registrado: ${METHODS[row.pay_method].label}, ${formatMoney(row.paid_amount, METHODS[row.pay_method].currency)} (${dayMonth(row.paid_on)})`]
      : []),
  ].join("\n");
}
