"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { findTwin, matchesSearch, type KnownClient, type PickedClient } from "@/lib/agenda/clients";
import { formatPhone, normalizePhone } from "@/lib/agenda/messages";
import { dayMonth } from "@/lib/salon/dates";

type Props = { clients: KnownClient[]; picked: PickedClient | null; onPick: (client: PickedClient | null) => void; title?: string };

const phoneText = (phone: string | null) => (phone ? formatPhone(phone) : "Sin WhatsApp");
const details = (c: KnownClient) => [phoneText(c.client_phone), c.last_visit && `última visita ${dayMonth(c.last_visit)}`].filter(Boolean).join(" · ");

export function ClientPicker({ clients, picked, onPick, title = "¿Para quién es la cita?" }: Props) {
  const fieldId = useId();
  const [creating, setCreating] = useState(clients.length === 0);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [twin, setTwin] = useState<KnownClient | null>(null);
  const [asked, setAsked] = useState(false);

  const clearNotice = () => { setError(null); setTwin(null); setAsked(false); };
  const choose = (c: KnownClient) => { clearNotice(); setCreating(false); setSearch(""); onPick({ name: c.client_name, phone: c.client_phone, isNew: false }); };
  const openForm = () => {
    const typed = search.trim();
    const isNumber = typed !== "" && !/\p{L}/u.test(typed);
    setName(isNumber ? "" : typed);
    setPhone(isNumber ? typed : "");
    clearNotice();
    setCreating(true);
  };
  const create = (isOther: boolean) => {
    const fullName = name.trim();
    const digits = phone.trim() === "" ? null : normalizePhone(phone);
    clearNotice();
    if (fullName.length < 2) { setError("Escribe el nombre de la clienta."); return; }
    if (phone.trim() !== "" && !digits) { setError("Revisa el número de WhatsApp. Ejemplo: 0412 000 0000"); return; }
    const found = findTwin(clients, fullName, digits);
    if (found && (found.sameFile || !isOther)) {
      setTwin(found.client);
      setAsked(!found.sameFile);
      setError(found.reason);
      return;
    }
    onPick({ name: fullName, phone: digits, isNew: true });
  };
  const onEnter = (action?: () => void) => (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    action?.();
  };

  if (picked) {
    return (
      <section className="bk-client" aria-label="Clienta">
        <h2>Clienta</h2>
        <div className="bk-picked">
          <span className="bk-initial" aria-hidden="true">{picked.name.charAt(0).toUpperCase()}</span>
          <div><strong>{picked.name}</strong><small>{phoneText(picked.phone)}</small>{picked.isNew && <small>Clienta nueva</small>}</div>
          <button type="button" onClick={() => onPick(null)}>Cambiar</button>
        </div>
      </section>
    );
  }

  if (creating) {
    return (
      <section className="bk-client" aria-label="Clienta nueva">
        <h2>Clienta nueva</h2>
        <div className="fld"><label htmlFor={`${fieldId}-name`}>Nombre de la clienta</label><input id={`${fieldId}-name`} autoFocus autoComplete="off" maxLength={80} placeholder="Nombre y apellido" value={name} onKeyDown={onEnter(() => create(false))} onChange={(e) => { setName(e.target.value); clearNotice(); }} /></div>
        <div className="fld"><label htmlFor={`${fieldId}-phone`}>WhatsApp (opcional)</label><input id={`${fieldId}-phone`} type="tel" autoComplete="off" maxLength={30} placeholder="0412 000 0000" value={phone} onKeyDown={onEnter(() => create(false))} onChange={(e) => { setPhone(e.target.value); clearNotice(); }} /></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="bk-client-actions">
          {twin && <button type="button" className="btn-mini" onClick={() => choose(twin)}>Elegir a {twin.client_name}</button>}
          {twin && asked && <button type="button" className="btn-mini ghost" onClick={() => create(true)}>Es otra persona</button>}
          {!twin && <button type="button" className="btn-mini" onClick={() => create(false)}>Crear y seleccionar</button>}
          {clients.length > 0 && <button type="button" className="btn-mini ghost" onClick={() => { clearNotice(); setCreating(false); }}>Buscar en la lista</button>}
        </div>
      </section>
    );
  }

  const shown = clients.filter((c) => matchesSearch(c, search));
  return (
    <section className="bk-client" aria-label="Clienta">
      <h2>{title}</h2>
      <div className="fld"><label htmlFor={`${fieldId}-search`}>Buscar clienta</label><input id={`${fieldId}-search`} type="search" autoComplete="off" placeholder="Nombre o teléfono" value={search} onKeyDown={onEnter()} onChange={(e) => setSearch(e.target.value)} /></div>
      {shown.length > 0 ? (
        <ul className="bk-clients">
          {shown.map((c) => <li key={c.client_key}><button type="button" onClick={() => choose(c)}><strong>{c.client_name}</strong><small>{details(c)}</small></button></li>)}
        </ul>
      ) : <p className="bk-hint">No hay clientas con ese nombre o teléfono.</p>}
      <button type="button" className="bk-new-client" onClick={openForm}>+ {search.trim() ? `Crear “${search.trim()}”` : "Clienta nueva"}</button>
    </section>
  );
}
