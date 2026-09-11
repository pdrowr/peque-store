import { CLP } from "@/lib/format";
import type { Product } from "@/lib/types";
import { ProductImage } from "./ProductImage";

type Props = {
  open: boolean;
  query: string;
  onQuery: (q: string) => void;
  results: Product[];
  onOpen: (p: Product) => void;
  onClose: () => void;
};

export function SearchOverlay({ open, query, onQuery, results, onOpen, onClose }: Props) {
  if (!open) return null;
  return (
    <div className="search-overlay" onClick={onClose}>
      <div className="search-panel" onClick={(e) => e.stopPropagation()}>
        <div className="search-bar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#595959" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3-3" /></svg>
          <input autoFocus value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Busca prendas, marcas e inspiración…" />
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
        </div>
        <div className="search-results">
          {query.trim() === "" ? (
            <p className="search-hint">Escribe para buscar en el catálogo.</p>
          ) : results.length === 0 ? (
            <p className="search-hint">No existen resultados para &quot;{query}&quot;.</p>
          ) : results.map((p) => (
            <button className="search-row" key={p.id} onClick={() => onOpen(p)}>
              <ProductImage kind={p.kind} tone={p.tone} image={p.images[0]} style={{ width: 48, height: 54, borderRadius: 10 }} iconScale={0.8} />
              <div className="sr-info"><span>{p.name}</span><small>{p.brand}</small></div>
              <span className="sr-price">{CLP(p.price)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
