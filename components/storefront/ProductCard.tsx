import { CLP } from "@/lib/format";
import type { Product } from "@/lib/types";
import { HeartButton } from "./HeartButton";
import { ProductImage } from "./ProductImage";
import { Stars } from "./Stars";

type Props = {
  p: Product;
  layout: "grid" | "list";
  fav: boolean;
  onFav: (id: string) => void;
  onOpen: (p: Product) => void;
};

export const badgeClass = (badge: string) => `pbadge ${badge.includes("%") ? "sale" : "new"}`;

export function ProductCard({ p, layout, fav, onFav, onOpen }: Props) {
  const list = layout === "list";
  return (
    <article className={`pcard ${list ? "list" : ""}`} onClick={() => onOpen(p)}>
      <div className="pcard-media">
        <ProductImage kind={p.kind} tone={p.tone} image={p.images[0]} alt={p.name} />
        {p.badge && <span className={badgeClass(p.badge)}>{p.badge}</span>}
        <HeartButton active={fav} onClick={(e) => { e.stopPropagation(); onFav(p.id); }} />
      </div>
      <div className="pcard-body">
        <span className="pcard-brand">{p.brand}</span>
        <h3 className="pcard-name">{p.name}</h3>
        <div className="pcard-meta">
          <Stars value={p.rating} />
          <span className="pcard-reviews">({p.reviews})</span>
        </div>
        <div className="pcard-foot">
          <div className="pcard-price">
            <span className="now">{CLP(p.price)}</span>
            {p.was && <span className="was">{CLP(p.was)}</span>}
          </div>
          {list && <button className="btn-mini" onClick={(e) => { e.stopPropagation(); onOpen(p); }}>Ver</button>}
        </div>
        {list && <p className="pcard-desc">{p.desc}</p>}
      </div>
    </article>
  );
}
