"use client";

import Link from "next/link";
import { useTransition } from "react";
import { duplicateProduct, toggleProductActive } from "@/app/admin/actions";

export function ProductRowActions({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="adm-row-actions">
      <Link href={`/admin/productos/${id}`} className="btn-mini ghost">Editar</Link>
      <button className="btn-mini ghost" disabled={pending} onClick={() => start(async () => { await toggleProductActive(id, !active); })}>
        {active ? "Desactivar" : "Activar"}
      </button>
      <button className="btn-mini ghost" disabled={pending} onClick={() => start(async () => { await duplicateProduct(id); })}>Duplicar</button>
    </div>
  );
}
