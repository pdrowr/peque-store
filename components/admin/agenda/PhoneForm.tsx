"use client";

import { useState } from "react";
import { saveClientPhone } from "@/app/admin/(panel)/salon/agenda/actions";
import { useSave } from "@/components/admin/salon/useSave";
import { formatPhone, isOtherClient } from "@/lib/agenda/messages";

type Props = { groupId: string; phone: string | null; wholeClient?: boolean };

export function PhoneForm({ groupId, phone, wholeClient = false }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { error, setError, pending, save } = useSave();
  const send = (join: boolean) => save(() => saveClientPhone({ group_id: groupId, phone: text, whole_client: wholeClient, join }), () => { setOpen(false); setText(""); });
  const close = () => { setOpen(false); setError(null); };

  if (!open) return <button type="button" className="adm-link-btn ag-phone-open" onClick={() => { setText(phone ? formatPhone(phone) : ""); setOpen(true); }}>{phone ? "Cambiar número" : "Agregar WhatsApp"}</button>;
  return (
    <form className="ag-phone" onSubmit={(e) => { e.preventDefault(); send(false); }}>
      <input className="adm-input" type="tel" inputMode="tel" autoComplete="off" autoFocus required aria-label="WhatsApp de la clienta" placeholder="0412 000 0000" value={text} onChange={(e) => { setText(e.target.value); setError(null); }} />
      {error && <p className="fld-err" role="alert">{error}</p>}
      <span className="adm-row-actions">
        {isOtherClient(error)
          ? <button type="button" className="btn-mini" disabled={pending} onClick={() => send(true)}>Sí, es la misma</button>
          : <button type="submit" className="btn-mini" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>}
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={close}>Cancelar</button>
      </span>
    </form>
  );
}
