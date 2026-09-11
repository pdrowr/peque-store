import type { MouseEventHandler } from "react";

type Props = { active: boolean; onClick: MouseEventHandler<HTMLButtonElement>; className?: string };

export function HeartButton({ active, onClick, className = "" }: Props) {
  return (
    <button className={`heart ${active ? "on" : ""} ${className}`} onClick={onClick} aria-label="Favorito" title="Guardar">
      <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? "var(--accent)" : "none"} stroke={active ? "var(--accent)" : "#1E1C28"} strokeWidth="1.8">
        <path d="M12 21s-7.5-4.7-9.7-9C.9 9 2 5.5 5.2 5c2-.3 3.6.9 4.8 2.4C11.2 5.9 12.8 4.7 14.8 5 18 5.5 19.1 9 17.7 12c-2.2 4.3-9.7 9-9.7 9z" />
      </svg>
    </button>
  );
}
