"use client";

import Link from "next/link";
import { useState } from "react";
import { linkVisitClient } from "@/app/admin/(panel)/salon/actions";
import { ClientPicker } from "@/components/booking/ClientPicker";
import type { KnownClient } from "@/lib/agenda/clients";
import type { VisitClient } from "@/lib/salon/visitClient";
import { useSave } from "./useSave";

type Props = { visitId: string; client: VisitClient | null; fixed: boolean; clients: KnownClient[] };

export function LinkClient({ visitId, client, fixed, clients }: Props) {
  const [open, setOpen] = useState(false);
  const { error, setError, pending, save } = useSave();
  const link = (picked: { name: string; phone: string | null } | null) => save(() => linkVisitClient({ id: visitId, client: picked }), () => setOpen(false));

  if (!open) {
    return (
      <span className="sal-client">
        {client && <Link href={`/admin/salon/agenda/clientas/${client.fileId}`} className="adm-link-btn">Ficha de {client.name}</Link>}
        {!fixed && <button type="button" className="adm-link-btn" onClick={() => { setError(null); setOpen(true); }}>{client ? "Cambiar clienta" : "Vincular clienta"}</button>}
      </span>
    );
  }
  return (
    <div className="sal-link-client">
      <fieldset disabled={pending}>
        <ClientPicker title="¿De quién es esta visita?" clients={clients} picked={null} onPick={(picked) => picked && link(picked)} />
      </fieldset>
      {error && <p className="fld-err" role="alert">{error}</p>}
      <span className="adm-row-actions">
        {client && <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => link(null)}>Quitar a {client.name}</button>}
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={() => setOpen(false)}>{pending ? "Guardando…" : "Cancelar"}</button>
      </span>
    </div>
  );
}
