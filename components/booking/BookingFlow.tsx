"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { BookingInput, BookingResult, SlotsInput, SlotsResult } from "@/lib/agenda/booking";
import type { KnownClient, PickedClient } from "@/lib/agenda/clients";
import type { Offer } from "@/lib/agenda/data";
import { formatPhone, normalizePhone, requestMessage, totalUsd, whatsappLink } from "@/lib/agenda/messages";
import { lacksMain, MAX_QUANTITY, quantityOf, toItems, workerCategories, type Quantities } from "@/lib/agenda/services";
import { nearestOpenDay } from "@/lib/agenda/slots";
import { formatClock, formatDurationRange } from "@/lib/agenda/time";
import type { OpenDay, PublicService } from "@/lib/agenda/types";
import { durationRange, FEET, isFeet, isPossible, joinNames, keepPossible, planVisit } from "@/lib/agenda/visit";
import { longDay } from "@/lib/salon/dates";
import { formatUsd, formatVes } from "@/lib/salon/money";
import { ClientPicker } from "./ClientPicker";
import { SlotPicker } from "./SlotPicker";

const NOON = 720;
const LAST_STEP = 4;
const OFFLINE = "No pudimos conectar. Revisa tu internet e inténtalo de nuevo.";

type Props = {
  mode: "client" | "salon";
  offer: Offer;
  rate: number | null;
  salonPhone?: string | null;
  initialDay?: string | null;
  initialWorkerId?: string;
  initialStarts?: number | null;
  exitHref?: string;
  clients?: KnownClient[];
  findSlots: (input: SlotsInput) => Promise<SlotsResult>;
  book: (input: BookingInput) => Promise<BookingResult>;
};

const PriceNote = () => <p className="bk-note">Este precio puede cambiar si en el salón se agrega algún servicio adicional.</p>;

const Check = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

export function BookingFlow({ mode, offer, rate, salonPhone, initialDay = null, initialWorkerId, initialStarts = null, exitHref, clients = [], findSlots, book }: Props) {
  const router = useRouter();
  const firstStep = initialWorkerId ? 2 : 1;
  const top = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(firstStep);
  const [workerId, setWorkerId] = useState<string | null | undefined>(initialWorkerId);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [quantities, setQuantities] = useState<Quantities>({});
  const [days, setDays] = useState<OpenDay[] | null>(null);
  const [day, setDay] = useState(initialDay);
  const [starts, setStarts] = useState<number | null>(null);
  const [wantedStarts, setWantedStarts] = useState(initialStarts);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [client, setClient] = useState<PickedClient | null>(null);
  const [booked, setBooked] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const bySalon = mode === "salon";

  useEffect(() => { top.current?.focus(); }, [step, booked]);

  const worker = offer.workers.find((w) => w.id === workerId);
  const byId = (ids: string[]) => ids.flatMap((id) => offer.services.find((s) => s.id === id) ?? []);
  const chosen = byId(serviceIds);
  const first = workerId ?? null;
  const { feetWorkerId } = offer;
  const { parts, people } = planVisit(chosen, first, feetWorkerId);
  const pair = parts.length > 1;
  const nameOf = (id: string) => offer.workers.find((w) => w.id === id)?.name;
  const salonDecides = !bySalon && feetWorkerId !== null && parts.some(isFeet);
  const known = parts.map((part, i) => (salonDecides && isFeet(part) ? undefined : booked?.[i] ?? (people[i].length === 1 ? nameOf(people[i][0]) : undefined)));
  const attending = people.map((ids, i) => ids.filter((id) => !booked || nameOf(id) === booked[i]));
  const duration = formatDurationRange(durationRange(attending, offer.minutesBy));
  const items = parts.flatMap((services, i) => toItems(services, quantities).map((item) => (pair && known[i] ? { ...item, name: `${item.name} (${known[i]})` } : item)));
  const total = totalUsd(items);
  const doesIt = (s: PublicService) => !first || s.worker_ids.includes(first);
  const fits = (s: PublicService) => isPossible([...chosen, s], first, feetWorkerId);
  const mains = offer.services.filter((s) => !s.is_addon && (doesIt(s) || s.category === FEET || serviceIds.includes(s.id)));
  const addons = offer.services.filter((s) => s.is_addon && (doesIt(s) || serviceIds.includes(s.id) || fits(s)));
  const missingMain = !bySalon && lacksMain(chosen, mains);
  const groups = [
    ...[...new Set(mains.map((s) => s.category))].map((category) => ({ title: category, hint: null, services: mains.filter((s) => s.category === category) })),
    ...(addons.length > 0 ? [{ title: "Adicionales", hint: mains.length > 0 ? "Súmalos a tu servicio principal." : null, services: addons }] : []),
  ];
  const knownNames = known.filter((n) => n !== undefined);
  const lead = knownNames.length > 0 ? joinNames(knownNames) : parts.length === 0 && worker ? worker.name : pair && !salonDecides ? "dos personas a la vez" : "cualquiera";
  const whoText = !salonDecides ? lead : pair ? `${lead} (los pies los asigna el salón)` : "la persona que asigne el salón";
  const withWho = `Con ${whoText}`;

  const pickWorker = (id: string | null) => {
    setWorkerId(id);
    setServiceIds((ids) => keepPossible(byId(ids), id, feetWorkerId).map((s) => s.id));
    setStep(2);
  };
  const toggleService = (id: string) =>
    setServiceIds((ids) => (ids.includes(id) ? keepPossible(byId(ids.filter((s) => s !== id)), first, feetWorkerId).map((s) => s.id) : [...ids, id]));
  const setQuantity = (id: string, quantity: number) => setQuantities((all) => ({ ...all, [id]: quantity }));

  const loadSlots = (message: string | null = null) =>
    start(async () => {
      setStarts(null);
      const result = await findSlots({ workerId: first, serviceIds }).catch(() => ({ ok: false, error: OFFLINE }) as const);
      if (!result.ok) { setError(result.error); return; }
      setDays(result.days);
      const opened = nearestOpenDay(result.days, day);
      setDay(opened);
      setError(message ?? (day && opened && opened !== day ? `No hay horas libres para esta cita el ${longDay(day)}. Te mostramos otro día.` : null));
      const isOpen = wantedStarts !== null && opened === day && result.days.some((d) => d.day === day && d.starts.includes(wantedStarts));
      if (isOpen && !message) { setStarts(wantedStarts); setStep(4); return; }
      if (wantedStarts !== null && opened === day && !message) setError(`A las ${formatClock(wantedStarts)} no hay espacio para esos servicios. Elige otra hora.`);
      setWantedStarts(null);
      setStep(3);
    });

  const submit = () => {
    if (bySalon && !client) { setError("Elige una clienta o crea una nueva."); return; }
    const contact = client ? { name: client.name, phone: client.phone ? formatPhone(client.phone) : "" } : { name, phone };
    const noName = contact.name.trim().length < 2;
    const noPhone = !client && phone.trim() === "";
    if (noName || noPhone) { setError(noName && noPhone ? "Escribe tu nombre y tu WhatsApp." : noName ? "Escribe tu nombre." : "Escribe tu WhatsApp. Lo necesitamos para avisarte de tu cita."); return; }
    if (!client && !normalizePhone(phone)) { setError("Revisa el número de WhatsApp. Ejemplo: 0412 000 0000"); return; }
    start(async () => {
      setError(null);
      const result = await book({ workerId: first, serviceIds, quantities: Object.fromEntries(chosen.filter((s) => s.per_unit).map((s) => [s.id, quantityOf(s, quantities)])), day: day!, starts: starts!, ...contact }).catch(() => ({ ok: false, error: OFFLINE }) as const);
      if (result.ok) {
        if (bySalon) router.push(`/admin/salon/agenda?dia=${day}&cita=${result.id}`);
        else setBooked(result.workerNames);
        return;
      }
      if (result.error.startsWith("Esa hora")) loadSlots(result.error);
      else setError(result.error);
    });
  };

  const restart = () => { setStep(1); setWorkerId(undefined); setServiceIds([]); setQuantities({}); setDays(null); setDay(null); setStarts(null); setBooked(null); setError(null); };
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
          <p>{withWho} · {duration}</p>
          <ul>{items.map((i) => <li key={i.id}><span>{i.name}</span><span>{formatUsd(i.price_usd)}</span></li>)}</ul>
          <div className="bk-total"><span>Total</span><strong>{formatUsd(total)}</strong></div>
          <PriceNote />
        </section>
        {salonPhone && (
          <div className="bk-notify">
            <a className="btn-primary wa big" target="_blank" rel="noreferrer" href={whatsappLink(salonPhone, requestMessage({ client_name: name, day: day!, starts: starts!, items }, whoText))}>Avisar al salón por WhatsApp</a>
            <p className="bk-hint">Así la ven más rápido. Tu solicitud ya quedó guardada aunque no escribas.</p>
          </div>
        )}
        <button type="button" className="bk-link" onClick={restart}>Reservar otra cita</button>
      </main>
    );
  }

  const canContinue = step === 2 ? chosen.length > 0 && !missingMain : step === 3 ? starts !== null : true;
  const next = () => { if (step === 2) loadSlots(); else if (step === 3) { setError(null); setStep(4); } else submit(); };
  const nextLabel = step === 2 ? (pending ? "Buscando horas…" : wantedStarts !== null ? "Continuar" : "Elegir día y hora") : step === 3 ? "Continuar" : pending ? "Guardando…" : bySalon ? "Agendar cita" : "Pedir cita";

  return (
    <>
      <main className="bk-main">
        <div className="bk-steps">
          {step === firstStep && exitHref && <Link className="bk-back" href={exitHref}>← Volver a la agenda</Link>}
          {step > firstStep && <button type="button" className="bk-back" disabled={pending} onClick={back}>← Volver</button>}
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
                  <span><strong>{w.name}</strong><small>{workerCategories(offer.services, w.id).join(" y ")}</small></span>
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
            {wantedStarts !== null && day && <p className="bk-when ag-cap">{longDay(day)}, {formatClock(wantedStarts)}</p>}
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
                          <span><strong>{s.name}</strong>{blocked && <small>{chosen.length > 0 ? "Nadie lo hace junto con lo que elegiste" : "Elige primero otro servicio"}</small>}</span>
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
          </>
        )}
        {step === 3 && days && (
          <>
            <h1 ref={top} tabIndex={-1}>Elige día y hora</h1>
            <p className="bk-sub">La cita dura {duration}. {withWho}.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <SlotPicker days={days} day={day} starts={starts} noon={NOON} onDay={(d) => { setDay(d); setStarts(null); setWantedStarts(null); }} onStart={(s) => { setStarts(s); setWantedStarts(null); }} />
          </>
        )}
        {step === 4 && (
          <form id="bk-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <h1 ref={top} tabIndex={-1}>{bySalon ? "Revisa y agenda la cita" : "Revisa y pide tu cita"}</h1>
            <section className="bk-card">
              <strong className="ag-cap">{when}</strong>
              <p>{withWho} · {duration}</p>
              <ul>{items.map((i) => <li key={i.id}><span>{i.name}</span><span>{formatUsd(i.price_usd)}</span></li>)}</ul>
              <div className="bk-total"><span>Total</span><strong>{formatUsd(total)}</strong></div>
              {rate && <small className="bk-ves">{formatVes(total * rate)} a la tasa de hoy</small>}
              {!bySalon && <PriceNote />}
            </section>
            {bySalon ? <ClientPicker clients={clients} picked={client} onPick={(c) => { setClient(c); setError(null); }} /> : (
              <>
                <div className="fld"><label htmlFor="bk-name">Tu nombre (obligatorio)</label><input id="bk-name" aria-required="true" autoComplete="name" maxLength={80} placeholder="Nombre y apellido" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="fld"><label htmlFor="bk-phone">Tu WhatsApp (obligatorio)</label><input id="bk-phone" aria-required="true" type="tel" autoComplete="tel" maxLength={30} placeholder="0412 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
                <p className="bk-hint">Te avisaremos por WhatsApp al aprobarla.</p>
              </>
            )}
          </form>
        )}
        {error && step !== 3 && <p className="form-error" role="alert">{error}</p>}
      </main>
      {step > 1 && (
        <footer className="bk-foot">
          {chosen.length > 0 && <span><strong>{formatUsd(total)}</strong><small>{missingMain ? "Falta elegir un servicio principal" : `${chosen.length} ${chosen.length === 1 ? "servicio" : "servicios"} · ${duration}`}</small></span>}
          <button type={step === LAST_STEP ? "submit" : "button"} form={step === LAST_STEP ? "bk-form" : undefined} className="btn-primary ok" disabled={!canContinue || pending} onClick={step === LAST_STEP ? undefined : next}>{nextLabel}</button>
        </footer>
      )}
    </>
  );
}
