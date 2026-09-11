"use client";

import { useState, useTransition } from "react";
import { placeOrder, type PlaceOrderResult } from "@/app/checkout/actions";
import { CLP } from "@/lib/format";
import type { CartItem } from "@/lib/types";
import { cartSubtotal } from "./CartDrawer";
import { ProductImage } from "./ProductImage";

export type CheckoutForm = { name: string; email: string; addr: string; city: string; phone: string; note: string };
type Field = keyof CheckoutForm;

type Props = {
  items: CartItem[];
  shipping: number;
  onBack: () => void;
  onPlaced: (result: PlaceOrderResult) => void;
};

const EMPTY: CheckoutForm = { name: "", email: "", addr: "", city: "", phone: "", note: "" };
const REQUIRED: Field[] = ["name", "email", "addr", "city", "phone"];

export function Checkout({ items, shipping, onBack, onPlaced }: Props) {
  const [form, setForm] = useState<CheckoutForm>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const subtotal = cartSubtotal(items);

  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const er: Partial<Record<Field, string>> = {};
    REQUIRED.forEach((f) => { if (form[f].trim() === "") er[f] = "Campo requerido"; });
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) er.email = "Correo inválido";
    if (form.phone && form.phone.replace(/\D/g, "").length < 8) er.phone = "Teléfono inválido";
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = () => {
    if (!validate()) return;
    setServerError(null);
    startTransition(async () => {
      const result = await placeOrder({
        customer: form,
        items: items.map((it) => ({ productId: it.id, color: it.color, size: it.size, qty: it.qty })),
      });
      if (!result.ok) { setServerError(result.error); return; }
      onPlaced(result);
    });
  };

  const F = ({ k, label, ph, wide, type = "text" }: { k: Field; label: string; ph: string; wide?: boolean; type?: string }) => (
    <div className={`fld ${wide ? "wide" : ""}`}>
      <label htmlFor={`co-${k}`}>{label}</label>
      <input id={`co-${k}`} type={type} className={errors[k] ? "err" : ""} value={form[k]} onChange={set(k)} placeholder={ph} />
      {errors[k] && <span className="fld-err">{errors[k]}</span>}
    </div>
  );

  return (
    <div className="checkout">
      <button className="back-link" onClick={onBack}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        Volver
      </button>

      <div className="checkout-grid">
        <div className="checkout-main">
          <div className="steps">
            <span className="step on">1 · Datos de envío</span>
            <span className="step-sep" />
            <span className="step">2 · Confirmar por WhatsApp</span>
          </div>

          <div className="form-card">
            <h2>Datos de envío</h2>
            <div className="form-grid">
              <F k="name" label="Nombre completo" ph="Tu nombre" wide />
              <F k="email" label="Correo electrónico" ph="tucorreo@mail.com" wide type="email" />
              <F k="addr" label="Dirección" ph="Calle y número" wide />
              <F k="city" label="Ciudad" ph="Santiago" />
              <F k="phone" label="Teléfono" ph="+56 9 ..." type="tel" />
              <div className="fld wide">
                <label htmlFor="co-note">Nota para la tienda (opcional)</label>
                <textarea id="co-note" className="fld-textarea" value={form.note} onChange={set("note")} placeholder="Horario de entrega, referencias, etc." rows={3} />
              </div>
            </div>
          </div>

          <div className="wa-note">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#25D366"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 12 12 0 0 0 4.6 4c1.7.7 2.1.6 2.8.5a2.5 2.5 0 0 0 1.6-1.1 2 2 0 0 0 .1-1.1c0-.1-.2-.2-.5-.3z" /></svg>
            <p>Al confirmar guardamos tu pedido y te llevamos a WhatsApp con el resumen listo para enviar. El pago se coordina por ese chat.</p>
          </div>

          {serverError && <p className="form-error">{serverError}</p>}

          <div className="checkout-nav">
            <button className="btn-primary big" onClick={submit} disabled={pending}>
              {pending ? "Guardando pedido…" : `Confirmar por WhatsApp · ${CLP(subtotal + shipping)}`}
            </button>
          </div>
        </div>

        <aside className="checkout-summary">
          <h3>Resumen</h3>
          <div className="sum-items">
            {items.map((it) => (
              <div className="sum-item" key={it.key}>
                <ProductImage kind={it.kind} tone={it.tone} image={it.image} style={{ width: 52, height: 58, borderRadius: 10, flex: "0 0 auto" }} iconScale={0.8} />
                <div className="sum-item-info"><span>{it.name}</span><small>Talla {it.size} · x{it.qty}</small></div>
                <span className="sum-item-price">{CLP(it.price * it.qty)}</span>
              </div>
            ))}
          </div>
          <div className="cart-line"><span>Subtotal</span><span>{CLP(subtotal)}</span></div>
          <div className="cart-line"><span>Envío</span><span>{shipping === 0 ? "Gratis" : CLP(shipping)}</span></div>
          <div className="cart-line total"><span>Total</span><span>{CLP(subtotal + shipping)}</span></div>
        </aside>
      </div>
    </div>
  );
}
