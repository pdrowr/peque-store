import { USD } from "@/lib/format";
import type { CartItem } from "@/lib/types";
import { ProductImage } from "./ProductImage";

type Props = {
  open: boolean;
  items: CartItem[];
  shipping: number;
  onClose: () => void;
  onQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onCheckout: () => void;
};

export const cartSubtotal = (items: CartItem[]) => items.reduce((s, it) => s + it.price * it.qty, 0);

export function CartDrawer({ open, items, shipping, onClose, onQty, onRemove, onCheckout }: Props) {
  const subtotal = cartSubtotal(items);
  return (
    <>
      <div className={`drawer-scrim ${open ? "open" : ""}`} onClick={onClose} />
      <aside className={`cart-drawer ${open ? "open" : ""}`} aria-hidden={!open}>
        <header className="cart-head">
          <h2>Tu carrito <span>{items.reduce((s, i) => s + i.qty, 0)}</span></h2>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </header>

        {items.length === 0 ? (
          <div className="cart-empty">
            <div className="cart-empty-art"><svg viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.4"><path d="M6 8h12l1 12H5zM9 8c0-2 1-3 3-3s3 1 3 3" /></svg></div>
            <p>Tu carrito está vacío</p>
            <button className="btn-primary" onClick={onClose}>Seguir comprando</button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map((it) => (
                <div className="cart-item" key={it.key}>
                  <ProductImage kind={it.kind} tone={it.tone} image={it.image} style={{ width: 76, height: 84, borderRadius: 12, flex: "0 0 auto" }} iconScale={0.85} />
                  <div className="cart-item-info">
                    <span className="ci-name">{it.name}</span>
                    <span className="ci-attr">Talla {it.size} · <i className="ci-dot" style={{ background: it.color }} /></span>
                    <div className="ci-bottom">
                      <div className="qty sm">
                        <button onClick={() => onQty(it.key, -1)}>−</button>
                        <span>{it.qty}</span>
                        <button onClick={() => onQty(it.key, 1)}>+</button>
                      </div>
                      <span className="ci-price">{USD(it.price * it.qty)}</span>
                    </div>
                  </div>
                  <button className="ci-remove" onClick={() => onRemove(it.key)} aria-label="Quitar">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" /></svg>
                  </button>
                </div>
              ))}
            </div>
            <footer className="cart-foot">
              <div className="cart-line"><span>Subtotal</span><span>{USD(subtotal)}</span></div>
              <div className="cart-line"><span>Envío</span><span>{shipping === 0 ? "Gratis" : USD(shipping)}</span></div>
              <div className="cart-line total"><span>Total</span><span>{USD(subtotal + shipping)}</span></div>
              <button className="btn-primary big" onClick={onCheckout}>Finalizar pedido</button>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
