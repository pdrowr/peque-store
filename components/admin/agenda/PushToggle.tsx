"use client";

import { useEffect, useState } from "react";
import { removeDevice, saveDevice, sendTest } from "@/lib/push/actions";
import { currentSubscription, pushSupport, subscribe, toDevice } from "@/lib/push/device";
import { useSave } from "../salon/useSave";

type State = "loading" | "off" | "on" | "blocked" | "needs-install" | "none";

export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("loading");
  const [tested, setTested] = useState(false);
  const { error, setError, pending, save } = useSave();

  useEffect(() => {
    let cancelled = false;
    const check = async (): Promise<State> => {
      const support = pushSupport();
      if (support !== "ok") return support;
      if (Notification.permission === "denied") return "blocked";
      if (Notification.permission !== "granted" || !(await currentSubscription())) return "off";
      return (await saveDevice(toDevice(await subscribe(publicKey)))).ok ? "on" : "off";
    };
    check().catch((): State => "off").then((next) => { if (!cancelled) setState(next); });
    return () => { cancelled = true; };
  }, [publicKey]);

  const activate = () => {
    setTested(false);
    // iPhones only show the permission question when it is asked directly from the tap.
    const permission = Notification.requestPermission();
    save(async () => {
      const answer = await permission;
      if (answer === "denied") { setState("blocked"); return { ok: true }; }
      if (answer !== "granted") return { ok: false, error: "Falta permitir las notificaciones en la pregunta del navegador." };
      const subscription = await subscribe(publicKey).catch(() => null);
      if (!subscription) return { ok: false, error: "Este navegador no pudo activar las notificaciones. Revisa la conexión e inténtalo de nuevo." };
      const result = await saveDevice(toDevice(subscription));
      if (result.ok) setState("on");
      return result;
    });
  };

  const deactivate = () => save(async () => {
    const subscription = await currentSubscription();
    if (!subscription) return { ok: true };
    const result = await removeDevice(subscription.endpoint);
    if (result.ok) await subscription.unsubscribe();
    return result;
  }, () => { setState("off"); setTested(false); });

  const test = () => save(async () => sendTest((await currentSubscription())?.endpoint ?? ""), () => setTested(true));

  if (state === "loading" || state === "none") return null;
  if (state === "needs-install") {
    return (
      <details className="ag-push">
        <summary>Recibir avisos de citas nuevas en este iPhone</summary>
        <ol>
          <li>Abre esta página en Safari, toca Compartir y luego «Agregar a inicio». Si te aparece «Abrir como app web», déjalo activado.</li>
          <li>Abre Peque Nails desde el ícono nuevo e inicia sesión.</li>
          <li>En la agenda, toca «Activar notificaciones».</li>
        </ol>
        <p>Necesitas iOS 16.4 o más nuevo.</p>
      </details>
    );
  }
  return (
    <div className="ag-push" role="group" aria-label="Notificaciones">
      {state === "blocked" && <p>Las notificaciones están bloqueadas en este dispositivo. Permítelas en los ajustes del navegador o del teléfono y vuelve a abrir la agenda.</p>}
      {state === "off" && <><p>Recibe un aviso en este dispositivo cuando una clienta pida una cita.</p><button type="button" className="btn-mini" disabled={pending} onClick={activate}>{pending ? "Activando…" : "Activar notificaciones"}</button></>}
      {state === "on" && (
        <>
          <p role="status">{tested ? "Prueba enviada. Debería llegarte en unos segundos." : "Notificaciones activadas en este dispositivo."}</p>
          <button type="button" className="adm-link-btn" disabled={pending} onClick={() => { setError(null); test(); }}>Enviar prueba</button>
          <button type="button" className="adm-link-btn" disabled={pending} onClick={deactivate}>Desactivar</button>
        </>
      )}
      {error && <p className="fld-err" role="alert">{error}</p>}
    </div>
  );
}
