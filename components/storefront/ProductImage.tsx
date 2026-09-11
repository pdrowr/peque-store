import type { CSSProperties } from "react";
import { iconPath } from "@/lib/icons";

type Props = {
  kind: string;
  tone: string;
  image?: string | null;
  style?: CSSProperties;
  iconScale?: number;
  alt?: string;
};

export function ProductImage({ kind, tone, image, style, iconScale = 1, alt = "" }: Props) {
  if (image) {
    return (
      <div className="pimg" style={{ background: tone, ...style }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={alt} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    );
  }
  return (
    <div className="pimg" style={{ background: tone, ...style }}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="rgba(30,28,40,.42)"
        strokeWidth="0.9"
        strokeLinejoin="round"
        strokeLinecap="round"
        style={{ width: `${52 * iconScale}%`, height: `${52 * iconScale}%` }}
      >
        <path d={iconPath(kind)} />
      </svg>
    </div>
  );
}
