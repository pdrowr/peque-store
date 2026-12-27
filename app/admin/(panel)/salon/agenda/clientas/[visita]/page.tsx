import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientNameForm } from "@/components/admin/agenda/ClientNameForm";
import { ClientNote } from "@/components/admin/agenda/ClientNote";
import { DeleteClient } from "@/components/admin/agenda/DeleteClient";
import { PhoneForm } from "@/components/admin/agenda/PhoneForm";
import { getClientFile } from "@/lib/agenda/clientData";
import { isAway } from "@/lib/agenda/clients";
import { comeBackMessage, formatPhone, whatsappLink } from "@/lib/agenda/messages";
import { formatClock } from "@/lib/agenda/time";
import { STATUS_LABEL } from "@/lib/agenda/types";
import { dayMonthYear, today } from "@/lib/salon/dates";
import { formatUsd } from "@/lib/salon/money";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function ClientPage({ params }: { params: Promise<{ visita: string }> }) {
  const { visita } = await params;
  const file = UUID.test(visita) ? await getClientFile(await createClient(), visita) : null;
  if (!file) notFound();
  const { client, history } = file;
  const away = isAway(client, today());
  const facts = [
    ["Visitas", client.visits],
    ["Ha gastado", formatUsd(client.spent_usd)],
    ["Última visita", client.last_visit ? dayMonthYear(client.last_visit) : "—"],
    ["Ha faltado", client.no_shows],
  ];
  return (
    <>
      <Link href="/admin/salon/agenda/clientas" className="adm-link-btn">← Todas las clientas</Link>
      <div className="cl-head">
        <div>
          <h2>{client.client_name}</h2>
          <p className="adm-muted">{client.client_phone ? formatPhone(client.client_phone) : "Sin WhatsApp"}</p>
          <span className="cl-edits">
            <ClientNameForm key={client.client_name} groupId={visita} name={client.client_name} />
            <PhoneForm groupId={visita} phone={client.client_phone} wholeClient />
          </span>
        </div>
        {client.client_phone && <a className="btn-mini wa" href={away ? whatsappLink(client.client_phone, comeBackMessage(client.client_name)) : `https://wa.me/${client.client_phone}`} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
      </div>
      <div className="adm-stack">
        <section className="adm-panel">
          <dl className="cl-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {client.owed_usd > 0 && <p className="sal-diff">Debe {formatUsd(client.owed_usd)}. <Link href="/admin/salon/pendientes">Ver pendientes</Link></p>}
        </section>
        <section className="adm-panel"><h2>Notas</h2><ClientNote key={client.client_key} groupId={visita} note={client.note ?? ""} /></section>
        <section className="adm-panel">
          <h2>Historial</h2>
          <ul className="adm-list cl-list">
            {history.map((v) => (
              <li key={v.group_id}>
                <span className="sal-item">
                  <Link className="adm-strong" href={v.from_diary ? `/admin/salon?dia=${v.day}` : `/admin/salon/agenda?dia=${v.day}`}>{dayMonthYear(v.day)}{v.starts !== null && `, ${formatClock(v.starts)}`}</Link>
                  <small>{v.services}</small>
                  <small className="adm-muted">{[v.worker_names && `Con ${v.worker_names}`, v.from_diary && "Anotada en el Diario"].filter(Boolean).join(" · ")}{v.client_name !== client.client_name && ` · A nombre de ${v.client_name}`}</small>
                </span>
                <span className="cl-result"><span className={`ag-state ${v.status}`}>{STATUS_LABEL[v.status]}</span>{v.charged_usd > 0 && <strong>{formatUsd(v.charged_usd)}</strong>}{v.is_owed && <small className="sal-diff">Pendiente</small>}</span>
              </li>
            ))}
          </ul>
        </section>
        <DeleteClient groupId={visita} name={client.client_name} appointments={history.filter((v) => !v.from_diary).length} />
      </div>
    </>
  );
}
