"use client";

import { useState } from "react";
import type { SalonResult } from "@/app/admin/(panel)/salon/actions";
import { useSave } from "./useSave";

export function DeleteButton({ what, action }: { what: string; action: () => Promise<SalonResult> }) {
  const [asking, setAsking] = useState(false);
  const { error, pending, save } = useSave();
  if (!asking) return <button type="button" className="btn-mini ghost danger" aria-label={`Eliminar ${what}`} onClick={() => setAsking(true)}>Eliminar</button>;
  return (
    <span className="adm-row-actions">
      {error && <span className="fld-err">{error}</span>}
      <button type="button" className="btn-mini danger-solid" disabled={pending} onClick={() => save(action)}>{pending ? "Eliminando…" : "Sí, eliminar"}</button>
      <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => setAsking(false)}>Cancelar</button>
    </span>
  );
}
