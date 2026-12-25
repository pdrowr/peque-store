"use client";

import { formatClock } from "@/lib/agenda/time";

type Props = { label: string; blocks: number[]; value: number[]; onChange: (value: number[]) => void };

export function BlockToggles({ label, blocks, value, onChange }: Props) {
  const toggle = (block: number) => onChange(value.includes(block) ? value.filter((b) => b !== block) : [...value, block].sort((a, b) => a - b));
  return (
    <div className="ag-blocks" role="group" aria-label={label}>
      {blocks.map((block) => {
        const on = value.includes(block);
        return <button key={block} type="button" className={on ? "ag-block on" : "ag-block"} aria-pressed={on} onClick={() => toggle(block)}>{formatClock(block)}</button>;
      })}
      <button type="button" className="adm-link-btn" onClick={() => onChange(value.length > 0 ? [] : blocks)}>{value.length > 0 ? "Ninguno" : "Todos"}</button>
    </div>
  );
}
