"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { BookingInput, BookingResult, SlotsInput, SlotsResult } from "@/lib/agenda/booking";
import type { Offer } from "@/lib/agenda/data";
import { formatPhone, normalizePhone, requestMessage, totalUsd, whatsappLink } from "@/lib/agenda/messages";
import { lacksMain, MAX_QUANTITY, quantityOf, toItems, type Quantities } from "@/lib/agenda/services";
import { formatClock, formatDuration } from "@/lib/agenda/time";
import type { OpenDay, PublicService } from "@/lib/agenda/types";
import { isPossible, joinNames, keepPossible, peopleFor, splitVisit } from "@/lib/agenda/visit";
import { longDay } from "@/lib/salon/dates";
import { formatUsd, formatVes } from "@/lib/salon/money";
import { SlotPicker } from "./SlotPicker";

const NOON = 720;
const LAST_STEP = 4;
const ARTICLES: Record<string, string> = { Manos: "las ", Pies: "los " };
const OFFLINE = "No pudimos conectar. Revisa tu internet e inténtalo de nuevo.";

type Props = {
  mode: "client" | "salon";
  offer: Offer;
  rate: number | null;
  salonPhone?: string | null;
  findSlots: (input: SlotsInput) => Promise<SlotsResult>;
  book: (input: BookingInput) => Promise<BookingResult>;
};

const Check = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export function BookingFlow({ mode, offer, rate, salonPhone, findSlots, book }: Props) {
  const router = useRouter();
  const top = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(1);
  const [workerId, setWorkerId] = useState<string | null | undefined>(undefined);
  const [secondId, setSecondId] = useState<string | null | undefined>(undefined);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<Quantities>({});
  const [days, setDays] = useState<OpenDay[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [starts, setStarts] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [booked, setBooked] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const bySalon = mode === "salon";

  useEffect(() => { top.current?.focus(); }, [step, booked]);

  const worker = offer.workers.find((w) => w.id === workerId);
  const byId = (ids: string[]) => ids.flatMap((id) => offer.services.find((s) => s.id === id) ?? []);
  const chosen = byId(serviceIds);
  const first = workerId ?? null;
  const { minutes } = offer;
  const parts = splitVisit(chosen, first);
  const pair = parts.length > 1;
  const helpers = pair && first ? offer.workers.filter((w) => peopleFor(parts, first)[1].includes(w.id)) : [];
  const second = helpers.length === 1 ? helpers[0].id : helpers.some((w) => w.id === secondId) ? secondId! : secondId === null ? null : undefined;
  const missingHelper = helpers.length > 1 && second === undefined;
  const nameOf = (id: string | null | undefined) => offer.workers.find((w) => w.id === id)?.name;
  const known = booked ?? [nameOf(first), nameOf(second)];
  const items = parts.flatMap((services, i) => toItems(services, quantities).map((item) => (pair && known[i] ? { ...item, name: `${item.name} (${known[i]})` } : item)));
  const total = totalUsd(items);
  const doesIt = (s: PublicService) => !first || s.worker_ids.includes(first);
  const fits = (s: PublicService) => isPossible([...chosen, s], first);
  const ownCategories = new Set(offer.services.filter((s) => !s.is_addon && doesIt(s)).map((s) => s.category));
  const mains = offer.services.filter((s) => !s.is_addon && (doesIt(s) || (ownCategories.size > 0 && !ownCategories.has(s.category)) || serviceIds.includes(s.id)));
  const addons = offer.services.filter((s) => s.is_addon && (doesIt(s) || serviceIds.includes(s.id) || fits(s)));
  const missingMain = !bySalon && lacksMain(chosen, mains);
  const groups = [
    ...[...new Set(mains.map((s) => s.category))].map((category) => ({ title: category, hint: ownCategories.has(category) || mains.length === 0 ? null : `Lo hace otra persona a la misma hora.${chosen.length === 0 ? ` Primero elige algo con ${worker?.name}.` : ""}`, services: mains.filter((s) => s.category === category) })),
    ...(addons.length > 0 ? [{ title: "Adicionales", hint: mains.length > 0 ? "Súmalos a tu servicio principal." : null, services: addons }] : []),
  ];
  const names = [nameOf(first), nameOf(second)].filter(Boolean) as string[];
  const withWho = pair ? (names.length === 2 ? `Con ${joinNames(names)} a la vez` : names.length === 1 ? `Con ${names[0]} y otra persona a la vez` : "Con dos personas a la vez") : worker ? `Con ${worker.name}` : "Con cualquiera";
  const categoriesOf = (id: string) => [...new Set(offer.services.filter((s) => s.worker_ids.includes(id)).map((s) => s.category))].join(" y ");

  const pickWorker = (id: string | null) => {
    setWorkerId(id);
    setSecondId(undefined);
    setServiceIds((ids) => keepPossible(byId(ids), id).map((s) => s.id));
    setStep(2);
  };
  const toggleService = (id: string) =>
    setServiceIds((ids) => (ids.includes(id) ? keepPossible(byId(ids.filter((s) => s !== id)), first).map((s) => s.id) : [...ids, id]));
  const setQuantity = (id: string, quantity: number) => setQuantities((all) => ({ ...all, [id]: quantity }));

  const loadSlots = (message: string | null = null) =>
    start(async () => {
      setStarts(null);
      const result = await findSlots({ workerId: first, secondWorkerId: second ?? null, serviceIds }).catch(() => ({ ok: false, error: OFFLINE }) as const);
      if (!result.ok) { setError(result.error); return; }
      setDays(result.days);
      setDay((current) => (result.days.find((d) => d.day === current && d.starts.length > 0) ?? result.days.find((d) => d.starts.length > 0))?.day ?? null);
      setError(message);
      setStep(3);
    });

  const submit = () => {
    if (name.trim().length < 2) { setError(bySalon ? "Escribe el nombre de la clienta." : "Escribe tu nombre."); return; }
    if (!(bySalon && phone.trim() === "") && !normalizePhone(phone)) { setError("Revisa el número de WhatsApp. Ejemplo: 0412 000 0000"); return; }
    start(async () => {
      setError(null);
      const result = await book({ workerId: first, secondWorkerId: second ?? null, serviceIds, quantities: Object.fromEntries(chosen.filter((s) => s.per_unit).map((s) => [s.id, quantityOf(s, quantities)])), day: day!, starts: starts!, name, phone }).catch(() => ({ ok: false, error: OFFLINE }) as const);
      if (result.ok) {
        if (bySalon) router.push(`/admin/salon/agenda?dia=${day}&cita=${result.id}`);
        else setBooked(result.workerNames);
        return;
      }
      if (result.error.startsWith("Esa hora")) loadSlots(result.error);
      else setError(result.error);
    });
  };

  const restart = () => { setStep(1); setWorkerId(undefined); setSecondId(undefined); setServiceIds([]); setQuantities({}); setDays(null); setDay(null); setStarts(null); setBooked(null); setError(null); };
  const back = () => { setError(null); setStep(step - 1); };
  const when = day && starts !== null ? `${longDay(day)}, ${formatClock(starts)}` : "";

  if (booked) {
    return (
      <main className="bk-main">
        <div className="bk-done">
          <span className="bk-done-icon"><svg aria-hidden="true" width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg></span>
          <h1 ref={top} tabIndex={-1}>Recibimos tu solicitud</h1>
          <p className="bk-sub">Te apartamos la hora. Cuando el salón la apruebe, te escribimos por WhatsApp al <span className="bk-nowrap">{formatPhone(normalizePhone(phone)!)}</span>.</p>
        </div>
        <section className="bk-card">
          <strong className="ag-cap">{when}</strong>
          <p>Con {joinNames(booked)} · {formatDuration(minutes)}</p>
          <ul>{items.map((i) => <li key={i.id}><span>{i.name}</span><span>{formatUsd(i.price_usd)}</span></li>)}</ul>
          <div className="bk-total"><span>Total</span><strong>{formatUsd(total)}</strong></div>
        </section>
        {salonPhone && (
          <div className="bk-notify">
            <a className="btn-primary wa big" target="_blank" rel="noreferrer" href={whatsappLink(salonPhone, requestMessage({ client_name: name, day: day!, starts: starts!, items }, joinNames(booked)))}>Avisar al salón por WhatsApp</a>
            <p className="bk-hint">Así la ven más rápido. Tu solicitud ya quedó guardada aunque no escribas.</p>
          </div>
        )}
        <button type="button" className="bk-link" onClick={restart}>Reservar otra cita</button>
      </main>
    );
  }

  const secondWork = `${ARTICLES[parts[1]?.[0].category] ?? ""}${parts[1]?.[0].category.toLowerCase()}`;
  const canContinue = step === 2 ? chosen.length > 0 && !missingMain && !missingHelper : step === 3 ? starts !== null : true;
  const next = () => { if (step === 2) loadSlots(); else if (step === 3) { setError(null); setStep(4); } else submit(); };
  const nextLabel = step === 2 ? (pending ? "Buscando horas…" : "Elegir día y hora") : step === 3 ? "Continuar" : pending ? "Guardando…" : bySalon ? "Agendar cita" : "Pedir cita";

  return (
    <>
      <main className="bk-main">
        <div className="bk-steps">
          {step > 1 && <button type="button" className="bk-back" disabled={pending} onClick={back}>← Volver</button>}
          <span>Paso {step} de {LAST_STEP}</span>
        </div>
        {step === 1 && (
          <>
            <h1 ref={top} tabIndex={-1}>{bySalon ? "¿Con quién se atiende?" : "¿Con quién te quieres atender?"}</h1>
            <p className="bk-sub">Luego verás solo los servicios que hace.</p>
            <div className="bk-list">
              {offer.workers.map((w) => (
                <button key={w.id} type="button" className={`bk-worker ${workerId === w.id ? "on" : ""}`} aria-pressed={workerId === w.id} onClick={() => pickWorker(w.id)}>
                  <span className="bk-initial" aria-hidden="true">{w.name.charAt(0)}</span>
                  <span><strong>{w.name}</strong><small>{categoriesOf(w.id)}</small></span>
                </button>
              ))}
              {offer.workers.length > 1 && (
                <button type="button" className={`bk-worker ${workerId === null ? "on" : ""}`} aria-pressed={workerId === null} onClick={() => pickWorker(null)}>
                  <span className="bk-initial" aria-hidden="true">?</span>
                  <span><strong>Cualquiera</strong><small>Más horas disponibles</small></span>
                </button>
              )}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h1 ref={top} tabIndex={-1}>{bySalon ? "¿Qué se va a hacer?" : "¿Qué te vas a hacer?"}</h1>
            <p className="bk-sub">Puedes elegir varios. {withWho}.</p>
            {groups.map(({ title, hint, services }) => (
              <section key={title} className="bk-group">
                <h2>{title}</h2>
                {hint && <p className="bk-hint bk-group-hint">{hint}</p>}
                <div className="bk-services">
                  {services.map((s) => {
                    const on = serviceIds.includes(s.id);
                    const blocked = !on && !fits(s);
                    const quantity = quantityOf(s, quantities);
                    return (
                      <div key={s.id} className={on ? "bk-service on" : "bk-service"}>
                        <button type="button" className="bk-toggle" aria-pressed={on} disabled={blocked} onClick={() => toggleService(s.id)}>
                          <span className="bk-box">{on && <Check />}</span>
                          <span><strong>{s.name}</strong>{blocked && chosen.length > 0 && <small>Nadie lo hace junto con lo que elegiste</small>}</span>
                          <span className="bk-price">{formatUsd(s.price_usd)}{s.per_unit && " c/u"}</span>
                        </button>
                        {on && s.per_unit && (
                          <div className="bk-quantity" role="group" aria-label={`Cantidad de ${s.name}`}>
                            <span>¿Cuántas?</span>
                            <button type="button" aria-label="Quitar una" disabled={quantity <= 1} onClick={() => setQuantity(s.id, quantity - 1)}>−</button>
                            <output aria-live="polite">{quantity}</output>
                            <button type="button" aria-label="Agregar una" disabled={quantity >= MAX_QUANTITY} onClick={() => setQuantity(s.id, quantity + 1)}>+</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
            {helpers.length > 0 && (
              <section className="bk-group" aria-label="Segunda persona">
                <h2>¿Quién {bySalon ? "le" : "te"} hace {secondWork}?</h2>
                <p className="bk-hint bk-group-hint">{worker?.name} hace {parts[0][0].category.toLowerCase()} y la otra persona {parts[1][0].category.toLowerCase()}, a la misma hora.</p>
                <div className="bk-list">
                  {[...helpers, ...(helpers.length > 1 ? [{ id: null, name: "Cualquiera" }] : [])].map((w) => (
                    <button key={w.id ?? "any"} type="button" className={`bk-worker ${second === w.id ? "on" : ""}`} aria-pressed={second === w.id} onClick={() => setSecondId(w.id)}>
                      <span className="bk-initial" aria-hidden="true">{w.id ? w.name.charAt(0) : "?"}</span>
                      <span><strong>{w.name}</strong>{!w.id && <small>Más horas disponibles</small>}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
        {step === 3 && days && (
          <>
            <h1 ref={top} tabIndex={-1}>Elige día y hora</h1>
            <p className="bk-sub">La cita dura {formatDuration(minutes)}. {withWho}.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <SlotPicker days={days} day={day} starts={starts} noon={NOON} onDay={(d) => { setDay(d); setStarts(null); }} onStart={setStarts} />
          </>
        )}
        {step === 4 && (
          <form id="bk-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <h1 ref={top} tabIndex={-1}>{bySalon ? "Revisa y agenda la cita" : "Revisa y pide tu cita"}</h1>
            <section className="bk-card">
              <strong className="ag-cap">{when}</strong>
              <p>{withWho} · {formatDuration(minutes)}</p>
              <ul>{items.map((i) => <li key={i.id}><span>{i.name}</span><span>{formatUsd(i.price_usd)}</span></li>)}</ul>
              <div className="bk-total"><span>Total</span><strong>{formatUsd(total)}</strong></div>
              {rate && <small className="bk-ves">{formatVes(total * rate)} a la tasa de hoy</small>}
            </section>
            <div className="fld"><label htmlFor="bk-name">{bySalon ? "Nombre de la clienta" : "Tu nombre"}</label><input id="bk-name" autoComplete={bySalon ? "off" : "name"} maxLength={80} placeholder="Nombre y apellido" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="fld"><label htmlFor="bk-phone">{bySalon ? "WhatsApp (opcional)" : "Tu WhatsApp"}</label><input id="bk-phone" type="tel" autoComplete={bySalon ? "off" : "tel"} maxLength={30} placeholder="0412 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            {!bySalon && <p className="bk-hint">Ahí te avisamos cuando el salón la apruebe. El pago se hace en el salón.</p>}
          </form>
        )}
        {error && step !== 3 && <p className="form-error" role="alert">{error}</p>}
      </main>
      {step > 1 && (
        <footer className="bk-foot">
          {chosen.length > 0 && <span><strong>{formatUsd(total)}</strong><small>{missingMain ? "Falta elegir un servicio principal" : missingHelper ? `Elige quién hace ${secondWork}` : `${chosen.length} ${chosen.length === 1 ? "servicio" : "servicios"} · ${formatDuration(minutes)}`}</small></span>}
          <button type={step === LAST_STEP ? "submit" : "button"} form={step === LAST_STEP ? "bk-form" : undefined} className="btn-primary ok" disabled={!canContinue || pending} onClick={step === LAST_STEP ? undefined : next}>{nextLabel}</button>
        </footer>
      )}
    </>
  );
}
