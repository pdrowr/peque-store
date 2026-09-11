"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteProduct, duplicateProduct, toggleProductActive } from "@/app/admin/actions";

export function ProductRowActions({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const remove = () =>
    start(async () => {
      setError(null);
      const res = await deleteProduct(id);
      if (!res.ok) { setError(res.error ?? "No se pudo eliminar"); return; }
      setConfirm(false);
      router.refresh();
    });

  if (confirm) {
    return (
      <div className="adm-row-actions">
        <span className="adm-muted">¿Eliminar «{name}»?</span>
        <button className="btn-mini danger-solid" disabled={pending} onClick={remove}>{pending ? "Eliminando…" : "Sí, eliminar"}</button>
        <button className="btn-mini ghost" disabled={pending} onClick={() => setConfirm(false)}>Cancelar</button>
        {error && <span className="fld-err">{error}</span>}
      </div>
    );
  }

  return (
    <div className="adm-row-actions">
      <Link href={`/admin/productos/${id}`} className="btn-mini ghost">Editar</Link>
      <button className="btn-mini ghost" disabled={pending} onClick={() => start(async () => { await toggleProductActive(id, !active); })}>
        {active ? "Desactivar" : "Activar"}
      </button>
      <button className="btn-mini ghost" disabled={pending} onClick={() => start(async () => { await duplicateProduct(id); })}>Duplicar</button>
      <button className="btn-mini ghost danger" disabled={pending} onClick={() => setConfirm(true)}>Eliminar</button>
    </div>
  );
}
