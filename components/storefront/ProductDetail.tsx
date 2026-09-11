"use client";

import { useState } from "react";
import { USD } from "@/lib/format";
import type { Product, Settings } from "@/lib/types";
import { HeartButton } from "./HeartButton";
import { badgeClass } from "./ProductCard";
import { ProductImage } from "./ProductImage";
import { Stars } from "./Stars";

type Props = {
  p: Product;
  fav: boolean;
  settings: Settings;
  onFav: (id: string) => void;
  onAdd: (p: Product, sel: { color: string; size: string; qty: number }) => void;
  onBack: () => void;
  related: Product[];
  onOpen: (p: Product) => void;
};

export function ProductDetail({ p, fav, settings, onFav, onAdd, onBack, related, onOpen }: Props) {
  const [color, setColor] = useState(p.colors[0] ?? "#1E1C28");
  const [size, setSize] = useState(p.sizes[0] ?? "Única");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);

  const gallery: { image: string | null; tone: string }[] =
    p.images.length > 0
      ? p.images.map((image) => ({ image, tone: p.tone }))
      : [p.tone, "#EFE9DD", "#E6E6EA"].map((tone) => ({ image: null, tone }));
  const main = gallery[imgIndex] ?? gallery[0];
  const outOfStock = p.stock <= 0;

  const add = () => {
    if (outOfStock) return;
    onAdd(p, { color, size, qty });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="pdp">
      <button className="back-link" onClick={onBack}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        Volver al catálogo
      </button>

      <div className="pdp-grid">
        <div className="pdp-gallery">
          <div className="pdp-main">
            <ProductImage kind={p.kind} tone={main.tone} image={main.image} iconScale={1.15} alt={p.name} />
            {p.badge && <span className={badgeClass(p.badge)}>{p.badge}</span>}
          </div>
          <div className="pdp-thumbs">
            {gallery.map((g, i) => (
              <div className={`pdp-thumb ${i === imgIndex ? "on" : ""}`} key={i} onClick={() => setImgIndex(i)}>
                <ProductImage kind={p.kind} tone={g.tone} image={g.image} iconScale={0.8} alt="" />
              </div>
            ))}
          </div>
        </div>

        <div className="pdp-info">
          <span className="pdp-brand">{p.brand}</span>
          <h1 className="pdp-name">{p.name}</h1>
          <div className="pdp-rating">
            <Stars value={p.rating} size={16} />
            <span>{p.rating} · {p.reviews} reseñas</span>
          </div>
          <div className="pdp-price">
            <span className="now">{USD(p.price)}</span>
            {p.was && (<><span className="was">{USD(p.was)}</span>{p.badge && <span className="save">{p.badge}</span>}</>)}
          </div>
          <p className="pdp-desc">{p.desc}</p>

          {p.colors.length > 0 && (
            <div className="pdp-field">
              <label>Color</label>
              <div className="swatches">
                {p.colors.map((c) => (
                  <button key={c} className={`swatch ${color === c ? "on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
                ))}
              </div>
            </div>
          )}

          {p.sizes.length > 0 && (
            <div className="pdp-field">
              <label>Talla</label>
              <div className="sizes">
                {p.sizes.map((s) => (
                  <button key={s} className={`size ${size === s ? "on" : ""}`} onClick={() => setSize(s)}>{s}</button>
                ))}
              </div>
            </div>
          )}

          <div className="pdp-actions">
            <div className="qty">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(p.stock || 1, q + 1))}>+</button>
            </div>
            <button className={`btn-primary big ${added ? "ok" : ""}`} onClick={add} disabled={outOfStock} style={outOfStock ? { opacity: 0.5, cursor: "not-allowed" } : undefined}>
              {outOfStock ? "Sin stock" : added ? "✓ Agregado al carrito" : `Agregar · ${USD(p.price * qty)}`}
            </button>
            <HeartButton active={fav} onClick={() => onFav(p.id)} className="big" />
          </div>

          <ul className="pdp-perks">
            <li>Envío gratis sobre {USD(settings.freeShippingFrom)}</li>
            <li>Cambios y devoluciones en 30 días</li>
            <li>{p.stock > 0 ? `${p.stock} unidades disponibles` : "Sin stock"}</li>
          </ul>
        </div>
      </div>

      {related.length > 0 && (
        <div className="pdp-related">
          <h2>Combínalo con</h2>
          <div className="rel-row">
            {related.map((r) => (
              <article className="rel-card" key={r.id} onClick={() => onOpen(r)}>
                <ProductImage kind={r.kind} tone={r.tone} image={r.images[0]} alt={r.name} />
                <span className="rel-name">{r.name}</span>
                <span className="rel-price">{USD(r.price)}</span>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
