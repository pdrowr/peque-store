"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deletePromo, savePromo, type ActionState } from "@/app/admin/actions";
import { PromoBanner } from "@/components/storefront/PromoBanner";
import { ICON_KINDS, iconPath } from "@/lib/icons";
import type { Promo, PromoBolt, PromoRow } from "@/lib/types";

const PALETTE: { bg: string; fg: string }[] = [
  { bg: "#BDEAF2", fg: "#0C5560" }, { bg: "#E2D4F4", fg: "#3D2A66" }, { bg: "#FBE08A", fg: "#6B5400" },
  { bg: "#F8C6DC", fg: "#7A2A4E" }, { bg: "#E3E7D6", fg: "#3F4F2A" }, { bg: "#F6D9C7", fg: "#7A3F1F" },
];

export function PromoForm({ promo }: { promo?: PromoRow }) {
  const [state, setState] = useState<ActionState>({ ok: false });
  const [pending, startSave] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startSave(async () => {
      const result = await savePromo(state, formData);
      setState(result);
    });
  };
  const [title, setTitle] = useState(promo?.title ?? "Nueva promo");
  const [subtitle, setSubtitle] = useState(promo?.subtitle ?? "");
  const [bg, setBg] = useState(promo?.bg ?? PALETTE[0].bg);
  const [fg, setFg] = useState(promo?.fg ?? PALETTE[0].fg);
  const [kind, setKind] = useState<string>(promo?.icon_kind ?? "");
  const [bolts, setBolts] = useState(Boolean(promo?.bolts?.length));
  const [confirm, setConfirm] = useState(false);

  const previewBolts: PromoBolt[] = [
    { color: "#BA2454", style: { width: 54, top: 18, left: 24, transform: "rotate(-8deg)" } },
    { color: "#FFC93C", style: { width: 42, top: 90, left: 70, transform: "rotate(12deg)" } },
    { color: "#FFC93C", style: { width: 60, top: 30, right: 110, transform: "rotate(6deg)" } },
    { color: "#BA2454", style: { width: 34, bottom: 24, right: 60, transform: "rotate(-14deg)" } },
  ];
  const preview: Promo = {
    id: promo?.id ?? "preview", title, sub: subtitle || null, bg, fg, kind: kind || null,
    bolts: bolts ? previewBolts : null,
    gridPosition: 0, active: true,
  };

  return (
    <div className="adm-two form">
      <form onSubmit={onSubmit} className="adm-panel adm-form">
        {promo && <input type="hidden" name="original_id" value={promo.id} />}
        <div className="form-grid">
          <div className="fld"><label>Id (slug)</label><input name="id" required defaultValue={promo?.id ?? ""} pattern="[a-z0-9-]+" placeholder="invierno-2026" /></div>
          <div className="fld"><label>Posición en el grid</label><input name="grid_position" type="number" min={0} required defaultValue={promo?.grid_position ?? 2} /></div>
          <div className="fld wide"><label>Título</label><input name="title" required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="fld wide"><label>Subtítulo</label><input name="subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Opcional" /></div>
        </div>

        <h2>Colores</h2>
        <input type="hidden" name="bg" value={bg} />
        <input type="hidden" name="fg" value={fg} />
        <div className="swatches wrap">
          {PALETTE.map((p) => <button type="button" key={p.bg} className={`swatch ${bg === p.bg ? "on" : ""}`} style={{ background: p.bg }} onClick={() => { setBg(p.bg); setFg(p.fg); }} aria-label={p.bg} />)}
        </div>
        <div className="form-grid">
          <div className="fld"><label>Fondo</label><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="adm-color wide" /></div>
          <div className="fld"><label>Texto</label><input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="adm-color wide" /></div>
        </div>

        <h2>Decoración</h2>
        <label className="adm-check"><input type="checkbox" name="bolts" checked={bolts} onChange={(e) => setBolts(e.target.checked)} /> Rayos decorativos</label>
        <div className="fld">
          <label>Icono de prenda</label>
          <input type="hidden" name="icon_kind" value={kind} />
          <div className="adm-icon-grid small">
            <button type="button" className={`adm-icon ${kind === "" ? "on" : ""}`} onClick={() => setKind("")} title="Sin icono">—</button>
            {ICON_KINDS.map((k) => (
              <button type="button" key={k} className={`adm-icon ${kind === k ? "on" : ""}`} onClick={() => setKind(k)} title={k}>
                <svg viewBox="0 0 24 24" fill="none" stroke="rgba(30,28,40,.7)" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round"><path d={iconPath(k)} /></svg>
              </button>
            ))}
          </div>
        </div>

        <label className="adm-check big"><input type="checkbox" name="active" defaultChecked={promo?.active ?? true} /> Visible en la tienda</label>

        {state.error && <p className="form-error">{state.error}</p>}
        {state.ok && <p className="adm-success">Guardado.</p>}
        <div className="checkout-nav">
          <Link href="/admin/promos" className="btn-ghost">Volver</Link>
          <button className="btn-primary big" type="submit" disabled={pending}>{pending ? "Guardando…" : promo ? "Guardar cambios" : "Crear promo"}</button>
        </div>
      </form>

      <aside className="adm-stack">
        <section className="adm-panel">
          <h2>Vista previa</h2>
          <div className="adm-promo-preview"><PromoBanner data={preview} /></div>
        </section>
        {promo && (
          <section className="adm-panel danger">
            <h2>Eliminar</h2>
            {!confirm ? <button type="button" className="btn-ghost danger" onClick={() => setConfirm(true)}>Eliminar promo</button> : (
              <div className="adm-row-actions">
                <button type="button" className="btn-primary danger" onClick={() => deletePromo(promo.id)}>Sí, eliminar</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirm(false)}>Cancelar</button>
              </div>
            )}
          </section>
        )}
      </aside>
    </div>
  );
}
