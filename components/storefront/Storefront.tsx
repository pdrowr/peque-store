"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import type { PlaceOrderResult } from "@/app/checkout/actions";
import { CLP } from "@/lib/format";
import { iconPath } from "@/lib/icons";
import type { CartItem, Catalog, Product } from "@/lib/types";
import { CartDrawer, cartSubtotal } from "./CartDrawer";
import { Checkout } from "./Checkout";
import { Confirm } from "./Confirm";
import { ProductCard } from "./ProductCard";
import { ProductDetail } from "./ProductDetail";
import { PromoBanner } from "./PromoBanner";
import { SearchOverlay } from "./SearchOverlay";

type View = "catalog" | "product" | "checkout" | "confirm";
type Gender = "women" | "men";
type SortId = "rel" | "price-asc" | "price-desc" | "rating";

const SORTS: { id: SortId; label: string }[] = [
  { id: "rel", label: "Relevancia" },
  { id: "price-asc", label: "Precio: menor a mayor" },
  { id: "price-desc", label: "Precio: mayor a menor" },
  { id: "rating", label: "Mejor valorados" },
];

const FAVS_KEY = "lamore:favs";
const CART_KEY = "lamore:cart";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable (private mode, quota): the session still works in memory
  }
}

type Props = { catalog: Catalog; initialProduct?: Product | null };

export function Storefront({ catalog, initialProduct = null }: Props) {
  const { products, categories, promos, settings } = catalog;
  const [view, setView] = useState<View>(initialProduct ? "product" : "catalog");
  const [current, setCurrent] = useState<Product | null>(initialProduct);
  const [gender, setGender] = useState<Gender>("women");
  const [category, setCategory] = useState(categories[0]?.id ?? "new");
  const [sort, setSort] = useState<SortId>("rel");
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [onlySale, setOnlySale] = useState(false);
  const [maxPrice, setMaxPrice] = useState(0);
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [placed, setPlaced] = useState<Extract<PlaceOrderResult, { ok: true }> | null>(null);

  useEffect(() => {
    setFavs(new Set(readStorage<string[]>(FAVS_KEY, [])));
    setCart(readStorage<CartItem[]>(CART_KEY, []));
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) writeStorage(FAVS_KEY, Array.from(favs)); }, [favs, hydrated]);
  useEffect(() => { if (hydrated) writeStorage(CART_KEY, cart); }, [cart, hydrated]);

  useEffect(() => {
    const onPop = () => {
      const match = window.location.pathname.match(/^\/producto\/([^/]+)/);
      if (match) {
        const p = products.find((x) => x.sku === decodeURIComponent(match[1]));
        if (p) { setCurrent(p); setView("product"); return; }
      }
      setView("catalog");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [products]);

  const toggleFav = (id: string) =>
    setFavs((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const firstCategory = categories[0]?.id;
  const filtered = useMemo(() => {
    let list = products.slice();
    if (category === firstCategory || category === "new") list = list.filter((p) => p.gender === gender || p.gender === "unisex");
    else if (category === "inspiration") { /* show all */ }
    else list = list.filter((p) => p.cat === category && (p.gender === gender || p.gender === "unisex"));
    if (onlySale) list = list.filter((p) => p.was);
    if (maxPrice > 0) list = list.filter((p) => p.price <= maxPrice);
    if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (sort === "rating") list.sort((a, b) => b.rating - a.rating);
    return list;
  }, [products, gender, category, sort, onlySale, maxPrice, firstCategory]);
  const activeFilters = (onlySale ? 1 : 0) + (maxPrice > 0 ? 1 : 0);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => (p.name + " " + p.brand + " " + p.cat + " " + p.sku).toLowerCase().includes(q));
  }, [products, query]);

  const goHome = () => {
    setView("catalog");
    setCurrent(null);
    if (window.location.pathname !== "/") window.history.pushState(null, "", "/");
    window.scrollTo(0, 0);
  };
  const open = (p: Product) => {
    setCurrent(p);
    setView("product");
    setSearchOpen(false);
    window.history.pushState(null, "", `/producto/${encodeURIComponent(p.sku)}`);
    window.scrollTo(0, 0);
  };

  const addToCart = (p: Product, { color, size, qty }: { color: string; size: string; qty: number }) => {
    const key = p.id + "-" + color + "-" + size;
    setCart((c) => {
      const ex = c.find((i) => i.key === key);
      if (ex) return c.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i));
      return [...c, { key, id: p.id, sku: p.sku, name: p.name, kind: p.kind, tone: p.tone, image: p.images[0] ?? null, price: p.price, color, size, qty }];
    });
    setCartOpen(true);
  };
  const cartQty = (key: string, d: number) => setCart((c) => c.map((i) => (i.key === key ? { ...i, qty: Math.max(1, i.qty + d) } : i)));
  const cartRemove = (key: string) => setCart((c) => c.filter((i) => i.key !== key));
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cartSubtotal(cart);
  const shipping = subtotal === 0 || subtotal >= settings.freeShippingFrom ? 0 : settings.shippingCost;

  const showPromos = (category === firstCategory || category === "new") && sort === "rel" && activeFilters === 0;
  const promoAt = new Map(promos.map((pr) => [pr.gridPosition, pr]));
  const tiles: ({ promo: typeof promos[number]; k: string } | { product: Product; k: string })[] = [];
  filtered.forEach((p, i) => {
    const promo = showPromos ? promoAt.get(i) : undefined;
    if (promo) tiles.push({ promo, k: "promo-" + promo.id });
    tiles.push({ product: p, k: p.id });
  });

  const catLabel = categories.find((c) => c.id === category)?.label || "New In";
  const initial = settings.storeName.trim().charAt(0).toUpperCase() || "L";

  return (
    <div className="app-bg">
      <header className="topbar">
        <div className="topbar-in">
          <div className="logo" onClick={goHome} role="link" aria-label="Inicio"><Logo size={44} /></div>
          <button className="topsearch" onClick={() => setSearchOpen(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5B5868" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3-3" /></svg>
            <span>Busca prendas, marcas e inspiración…</span>
          </button>
          <div className="top-actions">
            <Link className="admin-link" href="/admin"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg><span>Panel admin</span></Link>
            <button className="cart-btn" onClick={() => setCartOpen(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></svg>
              Carrito {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
            </button>
            <button className="user-chip">
              <span className="user-av">{initial}</span>
              <span className="greet"><b>{settings.storeName}</b><small>Tienda online</small></span>
            </button>
          </div>
        </div>
      </header>

      {view === "catalog" && (
        <div className="shell">
          <aside className="explore">
            <h2>Explore</h2>
            <nav className="explore-nav">
              {categories.map((c) => (
                <button key={c.id} className={`exp-item ${category === c.id ? "on" : ""}`} onClick={() => setCategory(c.id)}>
                  <span className="exp-ico"><svg viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round"><path d={iconPath(c.kind)} /></svg></span>
                  {c.label}
                </button>
              ))}
            </nav>
            <div className="help-center">
              <span className="hc-dot"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.7-2.5 1.7-2.5 4" /><circle cx="12" cy="17" r=".5" fill="#fff" /></svg></span>
              Help Center
            </div>
          </aside>

          <main>
            <div className="cat-head">
              <h1 className="cat-title">
                <span className="bolt"><svg viewBox="0 0 24 24" fill="var(--accent)" stroke="var(--accent)" strokeWidth="1" strokeLinejoin="round"><polygon points="13 2 4 14 11 14 9 22 20 9 13 9" /></svg></span>
                {catLabel}
              </h1>
              <div className="cat-tools">
                <div className="seg">
                  <button className={gender === "women" ? "on" : ""} onClick={() => setGender("women")}>Women</button>
                  <button className={gender === "men" ? "on" : ""} onClick={() => setGender("men")}>Men</button>
                </div>
                <div className="sort-menu">
                  <button className="tool-pill" onClick={() => setSortOpen((o) => !o)}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 6h18M6 12h12M10 18h4" /></svg>
                    Ordenar
                  </button>
                  {sortOpen && (
                    <div className="sort-pop">
                      {SORTS.map((s) => <button key={s.id} className={sort === s.id ? "on" : ""} onClick={() => { setSort(s.id); setSortOpen(false); }}>{s.label}</button>)}
                    </div>
                  )}
                </div>
                <div className="sort-menu">
                  <button className="tool-pill dark" onClick={() => setFilterOpen((o) => !o)}>
                    {activeFilters > 0 && <span className="badge">{activeFilters}</span>}
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 5h18M6 12h12M10 19h4" /></svg>
                    Filtrar
                  </button>
                  {filterOpen && (
                    <div className="sort-pop filter-pop">
                      <div className="fp-row">
                        <span>Solo ofertas</span>
                        <label className="sf-toggle"><input type="checkbox" checked={onlySale} onChange={(e) => setOnlySale(e.target.checked)} /><span></span></label>
                      </div>
                      <div className="fp-label">Precio máximo</div>
                      {[0, 30000, 50000, 80000].map((v) => (
                        <button key={v} className={maxPrice === v ? "on" : ""} onClick={() => setMaxPrice(v)}>{v === 0 ? "Sin límite" : "Hasta " + CLP(v)}</button>
                      ))}
                      <button className="fp-clear" onClick={() => { setOnlySale(false); setMaxPrice(0); setFilterOpen(false); }}>Limpiar filtros</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <p className="result-count">{filtered.length} productos</p>

            <div className="grid">
              {tiles.map((tile) =>
                "promo" in tile
                  ? <PromoBanner key={tile.k} data={tile.promo} />
                  : <ProductCard key={tile.k} p={tile.product} layout="grid" fav={favs.has(tile.product.id)} onFav={toggleFav} onOpen={open} />
              )}
            </div>
            {filtered.length === 0 && <p className="search-hint">No hay productos con estos filtros.</p>}
          </main>
        </div>
      )}

      {view === "product" && current && (
        <div className="shell" style={{ display: "block", maxWidth: 1200 }}>
          <ProductDetail
            key={current.id}
            p={current}
            fav={favs.has(current.id)}
            settings={settings}
            onFav={toggleFav}
            onAdd={addToCart}
            onBack={goHome}
            onOpen={open}
            related={products.filter((r) => r.cat !== current.cat && r.id !== current.id).slice(0, 4)}
          />
        </div>
      )}

      {view === "checkout" && (
        cart.length === 0
          ? <div className="confirm"><h1>Tu carrito está vacío</h1><button className="btn-primary big" onClick={goHome}>Ir al catálogo</button></div>
          : <Checkout
              items={cart}
              shipping={shipping}
              onBack={() => { setView("catalog"); setCartOpen(true); }}
              onPlaced={(result) => {
                if (!result.ok) return;
                setPlaced(result);
                setCart([]);
                setView("confirm");
                window.scrollTo(0, 0);
                window.open(result.whatsappUrl, "_blank", "noopener");
              }}
            />
      )}

      {view === "confirm" && placed && <Confirm orderNumber={placed.orderNumber} whatsappUrl={placed.whatsappUrl} onHome={goHome} />}

      <CartDrawer open={cartOpen} items={cart} shipping={shipping} onClose={() => setCartOpen(false)}
        onQty={cartQty} onRemove={cartRemove}
        onCheckout={() => { setCartOpen(false); setView("checkout"); window.scrollTo(0, 0); }} />

      <SearchOverlay open={searchOpen} query={query} onQuery={setQuery}
        results={searchResults} onOpen={open} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
