"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProduct, saveProduct, type ActionState } from "@/app/admin/actions";
import { ICON_KINDS, iconPath } from "@/lib/icons";
import type { ProductRow } from "@/lib/types";
import { ImageUploader, type ImageRecord } from "./ImageUploader";

type Props = {
  categories: { id: string; label: string }[];
  product?: ProductRow;
  images?: ImageRecord[];
};

const TONES = ["#E7DAF7", "#CFE9EC", "#E3E7D6", "#F6D9C7", "#EFE9DD", "#F8C6DC", "#FBE08A", "#E6E6EA", "#BDEAF2", "#E2D4F4"];

export function ProductForm({ categories, product, images = [] }: Props) {
  const [state, setState] = useState<ActionState>({ ok: false });
  const [pending, startSave] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startSave(async () => {
      const result = await saveProduct(state, formData);
      setState(result);
    });
  };
  const [tone, setTone] = useState(product?.tone ?? TONES[0]);
  const [kind, setKind] = useState(product?.icon_kind ?? "tshirt");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const defaultCategory = categories.find((c) => /shein/i.test(c.id + " " + c.label))?.id ?? categories[0]?.id;
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const router = useRouter();
  const remove = () => {
    if (!product) return;
    startDelete(async () => {
      const res = await deleteProduct(product.id);
      if (!res.ok) { setDeleteError(res.error ?? "No se pudo eliminar"); return; }
      router.push("/admin/productos");
      router.refresh();
    });
  };

  return (
    <div className="adm-two form">
      <form onSubmit={onSubmit} className="adm-panel adm-form">
        {product && <input type="hidden" name="id" value={product.id} />}
        <h2>Datos básicos</h2>
        <div className="form-grid">
          <div className="fld wide"><label>Nombre</label><input name="name" required defaultValue={product?.name ?? ""} placeholder="Parka acolchada Winter" /></div>
          <div className="fld"><label>SKU</label><input name="sku" required defaultValue={product?.sku ?? ""} placeholder="LM-COAT-001" /></div>
          <div className="fld"><label>Marca</label><input name="brand" required defaultValue={product?.brand ?? "Shein"} /></div>
          <div className="fld">
            <label>Categoría</label>
            <select name="category_id" defaultValue={product?.category_id ?? defaultCategory} className="adm-input">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div className="fld">
            <label>Género</label>
            <select name="gender" defaultValue={product?.gender ?? "unisex"} className="adm-input">
              <option value="women">Women</option><option value="men">Men</option><option value="unisex">Unisex</option>
            </select>
          </div>
          <div className="fld wide"><label>Descripción</label><textarea name="description" className="fld-textarea" rows={3} defaultValue={product?.description ?? ""} /></div>
        </div>

        <h2>Precio y stock</h2>
        <div className="form-grid three">
          <div className="fld"><label>Precio (USD)</label><input name="price" type="number" min={0} step={0.01} inputMode="decimal" required defaultValue={product?.price ?? ""} placeholder="19.99" /></div>
          <div className="fld"><label>Precio anterior (USD)</label><input name="was" type="number" min={0} step={0.01} inputMode="decimal" defaultValue={product?.was ?? ""} placeholder="Opcional" /></div>
          <div className="fld"><label>Badge</label><input name="badge" defaultValue={product?.badge ?? ""} placeholder="-30% · Nuevo" /></div>
          <div className="fld"><label>Stock</label><input name="stock" type="number" min={0} required defaultValue={product?.stock ?? 0} /></div>
          <div className="fld"><label>Rating (0-5)</label><input name="rating" type="number" min={0} max={5} step={0.1} defaultValue={product?.rating ?? 5} /></div>
          <div className="fld"><label>Reseñas</label><input name="reviews" type="number" min={0} defaultValue={product?.reviews ?? 0} /></div>
        </div>

        <h2>Variantes</h2>
        <div className="form-grid">
          <div className="fld"><label>Colores (hex, separados por coma)</label><input name="colors" defaultValue={(product?.colors ?? []).join(", ")} placeholder="#C9B8E8, #2A2A33" /></div>
          <div className="fld"><label>Tallas (separadas por coma)</label><input name="sizes" defaultValue={(product?.sizes ?? []).join(", ")} placeholder="XS, S, M, L" /></div>
        </div>

        <h2>Apariencia sin foto</h2>
        <div className="form-grid">
          <div className="fld">
            <label>Fondo pastel</label>
            <input type="hidden" name="tone" value={tone} />
            <div className="swatches wrap">
              {TONES.map((t) => <button type="button" key={t} className={`swatch ${tone === t ? "on" : ""}`} style={{ background: t }} onClick={() => setTone(t)} aria-label={t} />)}
              <input type="color" value={tone} onChange={(e) => setTone(e.target.value)} className="adm-color" title="Color personalizado" />
            </div>
          </div>
          <div className="fld">
            <label>Icono</label>
            <input type="hidden" name="icon_kind" value={kind} />
            <div className="adm-icon-grid">
              {ICON_KINDS.map((k) => (
                <button type="button" key={k} className={`adm-icon ${kind === k ? "on" : ""}`} style={{ background: tone }} onClick={() => setKind(k)} title={k}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="rgba(30,28,40,.6)" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round"><path d={iconPath(k)} /></svg>
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="adm-check big"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Visible en la tienda</label>

        {state.error && <p className="form-error">{state.error}</p>}
        {state.ok && <p className="adm-success">Guardado.</p>}

        <div className="checkout-nav">
          <Link href="/admin/productos" className="btn-ghost">Volver</Link>
          <button className="btn-primary big" type="submit" disabled={pending}>{pending ? "Guardando…" : product ? "Guardar cambios" : "Crear producto"}</button>
        </div>
      </form>

      <aside className="adm-stack">
        <section className="adm-panel">
          <h2>Imágenes</h2>
          {product ? <ImageUploader productId={product.id} initial={images} /> : <p className="adm-muted">Guarda el producto primero para subir imágenes.</p>}
        </section>
        {product && (
          <section className="adm-panel danger">
            <h2>Eliminar</h2>
            <p className="adm-muted">Se borran también sus imágenes. Los pedidos que lo incluyan conservan el nombre y precio.</p>
            {!confirmDelete ? (
              <button type="button" className="btn-ghost danger" onClick={() => setConfirmDelete(true)}>Eliminar producto</button>
            ) : (
              <div className="adm-row-actions">
                <button type="button" className="btn-primary danger" disabled={deleting} onClick={remove}>{deleting ? "Eliminando…" : "Sí, eliminar"}</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>Cancelar</button>
              </div>
            )}
            {deleteError && <p className="fld-err">{deleteError}</p>}
          </section>
        )}
      </aside>
    </div>
  );
}
