"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteCategory, moveCategory, saveCategory, type ActionState } from "@/app/admin/actions";
import { ICON_KINDS, iconPath } from "@/lib/icons";
import type { CategoryRow } from "@/lib/types";

function CategoryForm({ category, onDone }: { category?: CategoryRow; onDone?: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    async (prev, fd) => { const r = await saveCategory(prev, fd); if (r.ok) onDone?.(); return r; },
    { ok: false }
  );
  const [kind, setKind] = useState(category?.icon_kind ?? "tshirt");
  return (
    <form action={action} className="adm-form inline">
      {category && <input type="hidden" name="original_id" value={category.id} />}
      <div className="form-grid three">
        <div className="fld"><label>Id (slug)</label><input name="id" required defaultValue={category?.id ?? ""} placeholder="clothing" pattern="[a-z0-9-]+" /></div>
        <div className="fld"><label>Nombre</label><input name="label" required defaultValue={category?.label ?? ""} placeholder="Clothing" /></div>
        <div className="fld">
          <label>Icono</label>
          <input type="hidden" name="icon_kind" value={kind} />
          <div className="adm-icon-grid small">
            {ICON_KINDS.map((k) => (
              <button type="button" key={k} className={`adm-icon ${kind === k ? "on" : ""}`} onClick={() => setKind(k)} title={k}>
                <svg viewBox="0 0 24 24" fill="none" stroke="rgba(30,28,40,.7)" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round"><path d={iconPath(k)} /></svg>
              </button>
            ))}
          </div>
        </div>
      </div>
      <label className="adm-check"><input type="checkbox" name="active" defaultChecked={category?.active ?? true} /> Visible</label>
      {state.error && <p className="fld-err">{state.error}</p>}
      <div className="adm-row-actions">
        <button className="btn-primary" type="submit" disabled={pending}>{pending ? "Guardando…" : category ? "Guardar" : "Crear categoría"}</button>
        {onDone && <button type="button" className="btn-ghost" onClick={onDone}>Cancelar</button>}
      </div>
    </form>
  );
}

export function CategoryManager({ categories, usage }: { categories: CategoryRow[]; usage: Record<string, number> }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<ActionState | { ok: boolean; error?: string }>) =>
    start(async () => { setError(null); const r = await fn(); if (!r.ok) setError(r.error ?? "Error"); });

  return (
    <>
      {error && <div className="adm-alert">{error}</div>}
      <section className="adm-panel">
        <ul className="adm-cat-list">
          {categories.map((c, i) => (
            <li key={c.id} className={c.active ? "" : "adm-row-off"}>
              {editing === c.id ? (
                <CategoryForm category={c} onDone={() => setEditing(null)} />
              ) : (
                <div className="adm-cat-row">
                  <span className="exp-ico"><svg viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round"><path d={iconPath(c.icon_kind)} /></svg></span>
                  <div className="adm-cat-info">
                    <span className="adm-strong">{c.label}</span>
                    <small className="adm-muted adm-mono">{c.id} · {usage[c.id] ?? 0} producto(s){!c.active && " · oculta"}</small>
                  </div>
                  <div className="adm-row-actions">
                    <button className="btn-mini ghost" disabled={pending || i === 0} onClick={() => run(() => moveCategory(c.id, -1))} aria-label="Subir">↑</button>
                    <button className="btn-mini ghost" disabled={pending || i === categories.length - 1} onClick={() => run(() => moveCategory(c.id, 1))} aria-label="Bajar">↓</button>
                    <button className="btn-mini ghost" onClick={() => setEditing(c.id)}>Editar</button>
                    <button className="btn-mini ghost danger" disabled={pending || (usage[c.id] ?? 0) > 0} title={(usage[c.id] ?? 0) > 0 ? "Tiene productos" : "Eliminar"} onClick={() => run(() => deleteCategory(c.id))}>Eliminar</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="adm-panel">
        {creating ? <CategoryForm onDone={() => setCreating(false)} /> : <button className="btn-primary" onClick={() => setCreating(true)}>+ Nueva categoría</button>}
      </section>
    </>
  );
}
