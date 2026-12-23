"use client";

import { useActionState, useState } from "react";
import { signIn, type ActionState } from "@/app/admin/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(signIn, { ok: false });
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="adm-form">
      <input type="hidden" name="next" value={next} />
      <div className="fld">
        <label htmlFor="email">Correo electrónico</label>
        <input id="email" name="email" type="email" required placeholder="tu@correo.cl" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="fld">
        <label htmlFor="password">Contraseña</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" />
      </div>
      {state.error && <p className="fld-err" role="alert">{state.error}</p>}
      <button className="btn-primary big" type="submit" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
