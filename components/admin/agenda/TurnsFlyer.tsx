"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_TURN_DAYS, shortClock, turnDay } from "@/lib/agenda/turns";
import type { OpenDay } from "@/lib/agenda/types";
import { drawFlyer, FLYER, type FlyerTheme } from "./drawFlyer";

const THEMES: { key: FlyerTheme; name: string }[] = [{ key: "vino", name: "Vino con estrellas" }, { key: "rosa", name: "Rosa" }, { key: "fotos", name: "Con mis fotos" }];
const DEFAULT_DAYS = 6;
const MAX_PHOTOS = 4;
const LOGO = "/logo-nails-beauty.png";

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo abrir la imagen. Prueba con una foto JPG o PNG."));
    image.src = src;
  });

export function TurnsFlyer({ days }: { days: OpenDay[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [picked, setPicked] = useState(() => days.filter((d) => d.starts.length > 0).slice(0, DEFAULT_DAYS).map((d) => d.day));
  const [theme, setTheme] = useState<FlyerTheme>("vino");
  const [title, setTitle] = useState("Turnos Disponibles");
  const [photos, setPhotos] = useState<HTMLImageElement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  const shown = days.filter((d) => picked.includes(d.day));

  useEffect(() => { setCanShare(navigator.canShare?.({ files: [new File([], "turnos.png", { type: "image/png" })] }) ?? false); }, []);

  useEffect(() => {
    let stale = false;
    const draw = async () => {
      const styles = getComputedStyle(canvas.current!);
      const fonts = { display: styles.getPropertyValue("--font-display"), body: styles.getPropertyValue("--font-poppins") };
      const [logo] = await Promise.all([loadImage(LOGO), document.fonts.load(`76px ${fonts.display}`), document.fonts.load(`400 40px ${fonts.body}`), document.fonts.load(`600 40px ${fonts.body}`)]);
      const ctx = canvas.current?.getContext("2d");
      if (!stale && ctx) drawFlyer(ctx, { theme, title, days: days.filter((d) => picked.includes(d.day)), logo, photos, fonts });
    };
    draw().catch((e: Error) => setError(e.message));
    return () => { stale = true; };
  }, [days, picked, theme, title, photos]);

  const toggle = (day: string) => setPicked((all) => (all.includes(day) ? all.filter((d) => d !== day) : [...all, day]));

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const urls = [...files].slice(0, MAX_PHOTOS).map((f) => URL.createObjectURL(f));
    try {
      setPhotos(await Promise.all(urls.map(loadImage)));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      urls.forEach((url) => URL.revokeObjectURL(url));
    }
  };

  const withFile = (use: (file: File) => void | Promise<void>) =>
    canvas.current!.toBlob((blob) => { if (blob) void use(new File([blob], `turnos-${shown[0].day}.png`, { type: "image/png" })); }, "image/png");

  const download = () => withFile((file) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  const share = () => withFile((file) => navigator.share({ files: [file] }).catch((e: Error) => { if (e.name !== "AbortError") setError("No se pudo compartir. Descarga la imagen y súbela desde tu galería."); }));

  return (
    <div className="adm-two ag-two">
      <section className="adm-panel tf-form" aria-label="Opciones de la imagen">
        <fieldset>
          <legend>Estilo</legend>
          <div className="ag-blocks">{THEMES.map((t) => <button key={t.key} type="button" className={`ag-block ${theme === t.key ? "on" : ""}`} aria-pressed={theme === t.key} onClick={() => setTheme(t.key)}>{t.name}</button>)}</div>
          {theme === "fotos" && (
            <label className="ag-field"><span className="ag-label">Fotos de fondo (hasta {MAX_PHOTOS})</span>
              <input className="adm-input" type="file" accept="image/*" multiple onChange={(e) => addPhotos(e.target.files)} />
              <small className="adm-muted">Se usan solo para esta imagen. No se guardan.</small>
            </label>
          )}
        </fieldset>
        <label className="ag-field"><span className="ag-label">Título</span><input className="adm-input" maxLength={26} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <fieldset>
          <legend>Días (máximo {MAX_TURN_DAYS})</legend>
          <div className="tf-days">
            {days.map(({ day, starts }) => (
              <label key={day}>
                <input type="checkbox" checked={picked.includes(day)} disabled={starts.length === 0 || (!picked.includes(day) && picked.length >= MAX_TURN_DAYS)} onChange={() => toggle(day)} />
                <strong>{turnDay(day)}</strong>
                <small>{starts.length > 0 ? starts.map(shortClock).join(", ") : "Sin turnos de manos"}</small>
              </label>
            ))}
          </div>
        </fieldset>
      </section>
      <section className="adm-panel tf-form tf-result" aria-label="Vista previa">
        <canvas ref={canvas} className="tf-preview" width={FLYER.width} height={FLYER.height} role="img" aria-label={`${title}: ${shown.map((d) => `${turnDay(d.day)} ${d.starts.map(shortClock).join(", ")}`).join(". ")}`} />
        {error && <p className="fld-err" role="alert">{error}</p>}
        <div className="tf-actions">
          {canShare && <button type="button" className="btn-primary ok" disabled={shown.length === 0} onClick={share}>Compartir</button>}
          <button type="button" className={canShare ? "btn-ghost" : "btn-primary ok"} disabled={shown.length === 0} onClick={download}>Descargar imagen</button>
        </div>
      </section>
    </div>
  );
}
