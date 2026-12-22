import Link from "next/link";
import { rateLabel } from "@/lib/salon/money";
import type { Day } from "@/lib/salon/types";

export function WeekRate({ rate }: { rate: Day | null }) {
  const label = !rate ? "Falta la tasa" : rate.is_custom ? rateLabel(rate) : `${rate.rate_kind === "USD" ? "Dólar" : "Euro"} BCV de cada día`;
  return <Link href={rate ? `/admin/salon?dia=${rate.day}` : "/admin/salon"}>{label}</Link>;
}
