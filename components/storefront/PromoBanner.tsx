import type { CSSProperties } from "react";
import { iconPath } from "@/lib/icons";
import type { Promo } from "@/lib/types";

export function PromoBanner({ data }: { data: Promo }) {
  return (
    <div className="promo" style={{ background: data.bg }}>
      {data.bolts && data.bolts.length > 0 && (
        <div className="promo-bolts" aria-hidden="true">
          {data.bolts.map((b, i) => (
            <svg key={i} viewBox="0 0 24 24" style={b.style as CSSProperties} fill={b.color} stroke="#1E1C28" strokeWidth="1.2" strokeLinejoin="round">
              <polygon points="13 2 4 14 11 14 9 22 20 9 13 9" />
            </svg>
          ))}
        </div>
      )}
      <div className="promo-text">
        <h3 style={{ color: data.fg || "#1E1C28" }}>{data.title}</h3>
        {data.sub && <p style={{ color: data.fg || "#1E1C28" }}>{data.sub}</p>}
      </div>
      {data.kind && (
        <div className="promo-art">
          <svg viewBox="0 0 24 24" fill="none" stroke="rgba(30,28,40,.5)" strokeWidth="0.8" strokeLinejoin="round" strokeLinecap="round">
            <path d={iconPath(data.kind)} />
          </svg>
        </div>
      )}
    </div>
  );
}
