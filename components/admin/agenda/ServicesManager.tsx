"use client";

import { useState } from "react";
import { deleteService, saveService } from "@/app/admin/(panel)/salon/agenda/actions";
import type { Service } from "@/lib/agenda/types";
import { amountToInput, formatUsd, parseAmount } from "@/lib/salon/money";
import { DeleteButton } from "../salon/DeleteButton";
import { AmountInput } from "../salon/MoneyFields";
import { useSave } from "../salon/useSave";

const CATEGORIES = ["Manos", "Pies"];

type TeamMember = { id: string; name: string; lines: { id: string; label: string }[] };

function ServiceForm({ team, service, onDone }: { team: TeamMember[]; service?: Service; onDone: () => void }) {
  const [name, setName] = useState(service?.name ?? "");
  const [category, setCategory] = useState(service?.category ?? CATEGORIES[0]);
  const [price, setPrice] = useState(service ? amountToInput(service.price_usd) : "");
  const [isAddon, setIsAddon] = useState(service?.is_addon ?? false);
  const [perUnit, setPerUnit] = useState(service?.per_unit ?? false);
  const [lineIds, setLineIds] = useState<string[]>(() => service?.line_ids.filter((id) => team.some((t) => t.lines.some((l) => l.id === id))) ?? []);
  const { error, setError, pending, save } = useSave();

  const lineFor = (member: TeamMember) => member.lines.find((l) => lineIds.includes(l.id));
  const setLine = (member: TeamMember, lineId: string | null) =>
    setLineIds((ids) => [...ids.filter((id) => !member.lines.some((l) => l.id === id)), ...(lineId ? [lineId] : [])]);
  const suggested = (member: TeamMember) => (member.lines.find((l) => l.label.toLowerCase().includes(category.toLowerCase())) ?? member.lines[0]).id;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const usd = parseAmount(price);
    if (!usd) { setError("Escribe el precio en dólares, por ejemplo 15 o 15,50"); return; }
    save(() => saveService({ id: service?.id ?? null, name, category, price_usd: usd, is_addon: isAddon, per_unit: perUnit, active: service?.active ?? true, line_ids: lineIds }), onDone);
  };

  return (
    <form className="sal-form ag-service-form" onSubmit={submit}>
      <div className="ag-grid">
        <label className="ag-field wide"><span className="ag-label">Servicio</span><input className="adm-input" required maxLength={60} placeholder="Semipermanente" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="ag-field"><span className="ag-label">Tipo</span><select className="adm-input" value={category} onChange={(e) => setCategory(e.target.value)}>{[...new Set([...CATEGORIES, category])].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="ag-field"><span className="ag-label">Se ofrece como</span><select className="adm-input" value={isAddon ? "addon" : "main"} onChange={(e) => setIsAddon(e.target.value === "addon")}><option value="main">Principal</option><option value="addon">Adicional</option></select></label>
        <div className="ag-field"><span className="ag-label">{perUnit ? "Precio por unidad" : "Precio"}</span><AmountInput label="Precio en dólares" symbol="$" value={price} onChange={setPrice} /></div>
      </div>
      <label className="adm-check"><input type="checkbox" checked={perUnit} onChange={(e) => setPerUnit(e.target.checked)} /> Se cobra por unidad: la clienta elige la cantidad</label>
      <fieldset className="ag-who">
        <legend className="ag-label">Quién lo hace</legend>
        {team.map((member) => {
          const line = lineFor(member);
          return (
            <div key={member.id} className="ag-who-row">
              <label className="adm-check"><input type="checkbox" checked={Boolean(line)} onChange={(e) => setLine(member, e.target.checked ? suggested(member) : null)} /> {member.name}</label>
              {line && member.lines.length > 1 && (
                <label className="adm-muted">Va al Diario en <select className="adm-input" value={line.id} onChange={(e) => setLine(member, e.target.value)}>{member.lines.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
              )}
            </div>
          );
        })}
      </fieldset>
      {error && <p className="fld-err">{error}</p>}
      <div className="ag-foot">
        <button type="button" className="btn-mini ghost" disabled={pending} onClick={onDone}>Cancelar</button>
        <button type="submit" className="btn-primary ok" disabled={pending}>{pending ? "Guardando…" : service ? "Guardar cambios" : "Agregar servicio"}</button>
      </div>
    </form>
  );
}

function ServiceRow({ team, service }: { team: TeamMember[]; service: Service }) {
  const [editing, setEditing] = useState(false);
  const { error, pending, save } = useSave();
  if (editing) return <li><ServiceForm team={team} service={service} onDone={() => setEditing(false)} /></li>;
  const names = team.filter((t) => t.lines.some((l) => service.line_ids.includes(l.id))).map((t) => t.name);
  return (
    <li className={service.active ? "" : "adm-row-off"}>
      <span className="sal-item"><strong>{service.name}</strong><small className="adm-muted">{service.is_addon && "Adicional · "}{names.length > 0 ? names.join(", ") : "Nadie lo hace: no se puede reservar"}</small>{error && <span className="fld-err">{error}</span>}</span>
      <strong>{formatUsd(service.price_usd)}{service.per_unit && " c/u"}</strong>
      <span className="adm-row-actions">
        <button type="button" className="btn-mini ghost" aria-label={`Editar ${service.name}`} onClick={() => setEditing(true)}>Editar</button>
        <button type="button" className="btn-mini ghost" disabled={pending || service.line_ids.length === 0} onClick={() => save(() => saveService({ ...service, active: !service.active }))}>{service.active ? "Ocultar" : "Mostrar"}</button>
        <DeleteButton what={service.name} action={() => deleteService(service.id)} />
      </span>
    </li>
  );
}

export function ServicesManager({ team, services }: { team: TeamMember[]; services: Service[] }) {
  const [adding, setAdding] = useState(services.length === 0);
  const categories = [...new Set(services.map((s) => s.category))];
  return (
    <div className="adm-stack ag-services">
      {adding
        ? <section className="adm-panel"><h2>Nuevo servicio</h2><ServiceForm team={team} onDone={() => setAdding(false)} /></section>
        : <button type="button" className="btn-primary" onClick={() => setAdding(true)}>Nuevo servicio</button>}
      {categories.map((category) => (
        <section key={category} className="adm-panel">
          <h2>{category}</h2>
          <ul className="adm-list sal-gap">{services.filter((s) => s.category === category).sort((a, b) => Number(a.is_addon) - Number(b.is_addon)).map((s) => <ServiceRow key={s.id} team={team} service={s} />)}</ul>
        </section>
      ))}
    </div>
  );
}
