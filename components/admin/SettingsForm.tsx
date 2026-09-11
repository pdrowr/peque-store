"use client";

import { useActionState } from "react";
import { saveSettings, type ActionState } from "@/app/admin/actions";
import type { Settings } from "@/lib/types";

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveSettings, { ok: false });
  return (
    <form action={action} className="adm-panel adm-form narrow">
      <h2>Tienda</h2>
      <div className="form-grid">
        <div className="fld wide"><label>Nombre de la tienda</label><input name="store_name" required defaultValue={settings.storeName} /></div>
        <div className="fld wide">
          <label>WhatsApp de pedidos</label>
          <input name="whatsapp_number" required defaultValue={settings.whatsappNumber} placeholder="56912345678" inputMode="numeric" />
          <small className="adm-muted">Solo dígitos, con código de país y sin el signo +. Los pedidos del checkout llegan a este número.</small>
        </div>
      </div>
      <h2>Envío</h2>
      <div className="form-grid">
        <div className="fld"><label>Costo de envío (USD)</label><input name="shipping_cost" type="number" min={0} step={0.01} inputMode="decimal" required defaultValue={settings.shippingCost} /></div>
        <div className="fld"><label>Envío gratis desde (USD)</label><input name="free_shipping_from" type="number" min={0} step={0.01} inputMode="decimal" required defaultValue={settings.freeShippingFrom} /></div>
      </div>
      {state.error && <p className="form-error">{state.error}</p>}
      {state.ok && <p className="adm-success">Ajustes guardados.</p>}
      <div className="checkout-nav"><button className="btn-primary big" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar ajustes"}</button></div>
    </form>
  );
}
