"use client";

import { saveConfig } from "@/app/admin/(panel)/salon/agenda/actions";
import type { AgendaConfig } from "@/lib/agenda/types";
import { useSave } from "../salon/useSave";

const LEADS = [[0, "Sin anticipación"], [2, "2 horas antes"], [4, "4 horas antes"], [24, "1 día antes"], [48, "2 días antes"]] as const;
const HORIZONS = [[7, "7 días"], [15, "15 días"], [30, "30 días"], [60, "60 días"]] as const;

export function ConfigForm({ config, team }: { config: AgendaConfig; team: { id: string; name: string }[] }) {
  const { error, pending, save } = useSave();
  const update = (patch: Partial<AgendaConfig>) => save(() => saveConfig({ ...config, ...patch }));
  return (
    <section className="adm-panel sal-form">
      <h2>Reservas de las clientas</h2>
      <label className="adm-check"><input type="checkbox" checked={config.enabled} disabled={pending} onChange={(e) => update({ enabled: e.target.checked })} /> Recibir reservas por la página</label>
      <p className="adm-muted">{config.enabled ? "La página está abierta. Cada solicitud espera tu aprobación." : "La página está cerrada. Ábrela cuando tengas listos los horarios y los servicios."}</p>
      <label className="ag-field"><span className="ag-label">Pueden reservar hasta</span>
        <select className="adm-input" value={config.lead_hours} disabled={pending} onChange={(e) => update({ lead_hours: Number(e.target.value) })}>
          {LEADS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="ag-field"><span className="ag-label">Agenda abierta para los próximos</span>
        <select className="adm-input" value={config.horizon_days} disabled={pending} onChange={(e) => update({ horizon_days: Number(e.target.value) })}>
          {HORIZONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="ag-field"><span className="ag-label">Los pies se asignan a</span>
        <select className="adm-input" value={config.feet_worker_id ?? ""} disabled={pending} onChange={(e) => update({ feet_worker_id: e.target.value || null })}>
          <option value="">Nadie fijo</option>
          {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <p className="adm-muted">Puedes cambiarla en cada cita antes de aprobarla.</p>
      {error && <p className="fld-err">{error}</p>}
    </section>
  );
}
