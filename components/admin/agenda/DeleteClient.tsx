"use client";

import { useState, useTransition } from "react";
import { deleteClient } from "@/app/admin/(panel)/salon/agenda/actions";

export function DeleteClient({ groupId, name, appointments }: { groupId: string; name: string; appointments: number }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const remove = () => start(async () => {
    setError(null);
    const result = await deleteClient(groupId);
    if (result) setError(result.error);
  });

  if (!asking) return <button type="button" className="btn-mini ghost danger cl-delete" onClick={() => setAsking(true)}>Eliminar clienta</button>;
  return (
    <section className="adm-panel danger ag-drop" aria-label="Eliminar clienta">
      <p><strong>¿Eliminar a {name}?</strong> {appointments > 0 ? `Se ${appointments === 1 ? "borra su cita" : `borran sus ${appointments} citas`} de la agenda, junto con su ficha y sus notas.` : "Se borran su ficha y sus notas."} Lo cobrado sigue en el Diario y en los reportes. No se puede deshacer.</p>
      {error && <p className="fld-err" role="alert">{error}</p>}
      <span className="adm-row-actions">
        <button type="button" className="btn-mini danger-solid" disabled={pending} onClick={remove}>{pending ? "Eliminando…" : "Sí, eliminar"}</button>
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => { setAsking(false); setError(null); }}>Cancelar</button>
      </span>
    </section>
  );
}
