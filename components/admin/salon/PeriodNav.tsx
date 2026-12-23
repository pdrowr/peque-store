"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, dayMonth, longDay, weekStart } from "@/lib/salon/dates";

type Props = { mode: "dia" | "semana"; value: string; today?: string; basePath: string };

export function PeriodNav({ mode, value, today, basePath }: Props) {
  const router = useRouter();
  const step = mode === "dia" ? 1 : 7;
  const next = addDays(value, step);
  const href = (day: string) => `${basePath}?${mode}=${day}`;
  const label = mode === "dia" ? longDay(value) : `${dayMonth(value)} – ${dayMonth(addDays(value, 6))}`;
  const name = mode === "dia" ? "día" : "semana";
  return (
    <div className="sal-period">
      <Link href={href(addDays(value, -step))} className="btn-mini ghost" aria-label={`${name} anterior`}>←</Link>
      <label className="sal-period-label">
        <span>{label}</span>
        <input
          type="date"
          aria-label={`Elegir ${name}`}
          value={value}
          max={today}
          onChange={(e) => e.target.value && router.push(href(mode === "dia" ? e.target.value : weekStart(e.target.value)))}
        />
      </label>
      {!today || next <= today
        ? <Link href={href(next)} className="btn-mini ghost" aria-label={`${name} siguiente`}>→</Link>
        : <button type="button" className="btn-mini ghost" disabled aria-label={`${name} siguiente`}>→</button>}
    </div>
  );
}
