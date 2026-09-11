"use client";

import { useActionState } from "react";
import { sendMagicLink, type ActionState } from "@/app/admin/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(sendMagicLink, { ok: false });
  if (state.ok) {
    return <div className="adm-success">Listo. Revisa tu correo y abre el enlace para entrar.</div>;
  }
  return (
    <form action={action} className="adm-form">
      <input type="hidden" name="next" value={next} />
      <div className="fld">
        <label htmlFor="email">Correo electrónico</label>
        <input id="email" name="email" type="email" required placeholder="tu@correo.cl" autoComplete="email" />
      </div>
      {state.error && <p className="fld-err">{state.error}</p>}
      <button className="btn-primary big" type="submit" disabled={pending}>{pending ? "Enviando…" : "Enviar enlace de acceso"}</button>
    </form>
  );
}
