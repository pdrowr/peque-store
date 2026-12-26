"use client";

import { useState } from "react";
import { saveClientNote } from "@/app/admin/(panel)/salon/agenda/actions";
import { useSave } from "@/components/admin/salon/useSave";

export function ClientNote({ groupId, note }: { groupId: string; note: string }) {
  const [text, setText] = useState(note);
  const { error, pending, save } = useSave();
  const changed = text.trim() !== note;
  return (
    <form className="cl-note" onSubmit={(e) => { e.preventDefault(); save(() => saveClientNote({ group_id: groupId, note: text })); }}>
      <textarea className="fld-textarea" rows={4} maxLength={1000} aria-label="Notas de la clienta" placeholder="Alergias, diseño favorito, cómo le gusta el largo…" value={text} onChange={(e) => setText(e.target.value)} />
      {error && <p className="fld-err" role="alert">{error}</p>}
      <button type="submit" className="btn-primary" disabled={pending || !changed}>{pending ? "Guardando…" : changed || !note ? "Guardar notas" : "Guardadas"}</button>
    </form>
  );
}
