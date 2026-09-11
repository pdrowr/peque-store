"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteOrder } from "@/app/admin/actions";
import type { OrderStatus } from "@/lib/types";

type Props = { id: string; number: number; status: OrderStatus; afterDelete?: "refresh" | "list"; compact?: boolean };

export function OrderDeleteButton({ id, number, status, afterDelete = "refresh", compact = false }: Props) {
  const [confirm, setConfirm] = useState(false);
  const [restock, setRestock] = useState(status === "pendiente" || status === "cancelado");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const remove = () =>
    start(async () => {
      setError(null);
      const res = await deleteOrder(id, restock);
      if (!res.ok) { setError(res.error ?? "No se pudo eliminar"); return; }
      if (afterDelete === "list") router.push("/admin/pedidos");
      router.refresh();
    });

  if (!confirm) {
    return (
      <button type="button" className={compact ? "btn-mini ghost danger" : "btn-ghost danger"} onClick={() => setConfirm(true)}>
        {compact ? "Eliminar" : "Eliminar pedido"}
      </button>
    );
  }

  return (
    <div className="adm-delete-box compact">
      <span className="adm-strong">¿Eliminar el pedido #{number}?</span>
      <label className="adm-check">
        <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
        Devolver las unidades al stock
      </label>
      {error && <span className="fld-err">{error}</span>}
      <div className="adm-row-actions">
        <button type="button" className="btn-mini danger-solid" disabled={pending} onClick={remove}>{pending ? "Eliminando…" : "Sí, eliminar"}</button>
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => setConfirm(false)}>Cancelar</button>
      </div>
    </div>
  );
}
