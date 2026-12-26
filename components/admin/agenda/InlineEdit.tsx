"use client";

import { useState, type InputHTMLAttributes } from "react";
import { useSave } from "@/components/admin/salon/useSave";
import { isOtherClient } from "@/lib/agenda/messages";
import type { SalonResult } from "@/lib/salon/mutate";

type Props = { openLabel: string; initial: string; input: InputHTMLAttributes<HTMLInputElement>; onSave: (text: string, join: boolean) => Promise<SalonResult> };

export function InlineEdit({ openLabel, initial, input, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { error, setError, pending, save } = useSave();
  const send = (join: boolean) => save(() => onSave(text, join), () => setOpen(false));
  const close = () => { setOpen(false); setError(null); };

  if (!open) return <button type="button" className="adm-link-btn ag-edit-open" onClick={() => { setText(initial); setOpen(true); }}>{openLabel}</button>;
  return (
    <form className="ag-edit" onSubmit={(e) => { e.preventDefault(); send(false); }}>
      <input className="adm-input" autoComplete="off" autoFocus required {...input} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} />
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
