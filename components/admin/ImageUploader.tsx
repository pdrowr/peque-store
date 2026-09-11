"use client";

import { useState } from "react";
import { deleteProductImage, registerProductImage, reorderProductImages } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/client";
import { publicImageUrl } from "@/lib/supabase/env";

export type ImageRecord = { id: string; storage_path: string; sort_order: number };

const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES = 3;

export function ImageUploader({ productId, initial }: { productId: string; initial: ImageRecord[] }) {
  const [images, setImages] = useState<ImageRecord[]>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = MAX_IMAGES - images.length;
  const full = remaining <= 0;

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const selected = Array.from(files);
    const accepted = selected.slice(0, Math.max(0, remaining));
    if (selected.length > accepted.length) setError(`Solo se pueden subir ${MAX_IMAGES} imágenes por producto. Se omitieron ${selected.length - accepted.length}.`);
    for (const file of accepted) {
      if (file.size > MAX_BYTES) { setError(`${file.name} supera 5 MB`); continue; }
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${productId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("products").upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) { setError(upErr.message); continue; }
      const res = await registerProductImage(productId, path);
      if (!res.ok || !("image" in res)) { setError(("error" in res && res.error) || "No se pudo registrar la imagen"); continue; }
      setImages((list) => [...list, res.image as ImageRecord]);
    }
    setBusy(false);
  };

  const remove = async (img: ImageRecord) => {
    setBusy(true);
    const res = await deleteProductImage(img.id, img.storage_path);
    if (!res.ok) setError(res.error ?? "No se pudo borrar");
    else setImages((list) => list.filter((i) => i.id !== img.id));
    setBusy(false);
  };

  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= images.length) return;
    const next = images.slice();
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
    await reorderProductImages(next.map((i) => i.id));
  };

  return (
    <div className="adm-images">
      <label className={`adm-dropzone ${busy ? "busy" : ""} ${full ? "full" : ""}`}>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden disabled={busy || full} onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        <span>{busy ? "Subiendo…" : full ? "Límite alcanzado" : `Subir imágenes (${images.length}/${MAX_IMAGES})`}</span>
        <small>{full ? `Elimina una imagen para subir otra · máximo ${MAX_IMAGES}` : `JPG, PNG, WebP o AVIF · máx. 5 MB · hasta ${MAX_IMAGES} por producto`}</small>
      </label>
      {error && <p className="fld-err">{error}</p>}
      {images.length > 0 && (
        <ul className="adm-thumbs">
          {images.map((img, i) => (
            <li key={img.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={publicImageUrl(img.storage_path)} alt="" />
              {i === 0 && <span className="adm-thumb-main">Principal</span>}
              <div className="adm-thumb-actions">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || busy} aria-label="Mover antes">←</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1 || busy} aria-label="Mover después">→</button>
                <button type="button" onClick={() => remove(img)} disabled={busy} aria-label="Eliminar" className="del">✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
