-- Two people can do the feet of one visit. Each one gets a part of the visit with half of the price.
create unique index agenda_appointments_group_worker_idx on public.agenda_appointments(group_id, worker_id);
drop index public.agenda_appointments_group_idx;
alter table public.agenda_items add column is_split boolean not null default false;

create or replace function public.agenda_set_services(p_id uuid, p_items jsonb)
returns void language plpgsql set search_path = public as $$
declare
  v_current agenda_appointments;
  v_workers uuid[];
  v_lines jsonb;
begin
  select * into v_current from agenda_appointments where id = p_id;
  perform 1 from agenda_appointments where group_id = v_current.group_id order by id for update;
  select * into v_current from agenda_appointments where id = p_id;
  if v_current.id is null or not (v_current.status in ('pending', 'confirmed') or (v_current.status = 'done' and v_current.visit_id is null)) then
    raise exception 'Esta cita ya no se puede cambiar.' using errcode = 'P0001';
  end if;
  if exists (select 1 from agenda_items i join agenda_appointments a on a.id = i.appointment_id where a.group_id = v_current.group_id and i.service_id is null) then
    raise exception 'Esta cita tiene un servicio que ya fue eliminado y no se puede editar.' using errcode = 'P0001';
  end if;

  select array_agg(distinct worker_id) into v_workers from jsonb_to_recordset(p_items) as x(worker_id uuid);
  if v_workers is null or cardinality(v_workers) > 3 then
    raise exception 'Elige de una a tres personas para la cita.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x(service_id uuid, worker_id uuid) join agenda_services s on s.id = x.service_id
    group by s.id having count(*) > 1 and (s.category <> 'Pies' or count(*) > 2 or count(distinct x.worker_id) < count(*))
  ) then
    raise exception 'Solo los pies se pueden dividir, y entre dos personas distintas.' using errcode = 'P0001';
  end if;

  -- Services that were already booked keep the price the client accepted.
  -- A service listed for two people is split in halves; the first one takes the odd cent.
  select jsonb_agg(jsonb_build_object('worker_id', x.worker_id, 'service_id', s.id, 'line_id', l.id, 'minutes', s.minutes, 'quantity', q.quantity,
    'name', s.name || case when q.quantity > 1 then ' ×' || q.quantity else '' end,
    'price_usd', case when x.share = 1 then t.usd - trunc(t.usd / x.shares, 2) * (x.shares - 1) else trunc(t.usd / x.shares, 2) end, 'is_split', x.shares > 1))
  into v_lines
  from (
    select (i.value->>'service_id')::uuid as service_id, (i.value->>'worker_id')::uuid as worker_id,
      max((i.value->>'quantity')::int) over (partition by i.value->>'service_id') as quantity,
      count(*) over (partition by i.value->>'service_id') as shares,
      row_number() over (partition by i.value->>'service_id' order by i.position) as share
    from jsonb_array_elements(p_items) with ordinality as i(value, position)
  ) x
  join agenda_services s on s.id = x.service_id
  join agenda_service_lines sl on sl.service_id = s.id
  join salon_lines l on l.id = sl.line_id and l.worker_id = x.worker_id and l.active
  cross join lateral (select case when s.per_unit then coalesce(x.quantity, 1) else 1 end as quantity) q
  left join lateral (
    select sum(i.price_usd) / max(i.quantity) as unit from agenda_items i join agenda_appointments a on a.id = i.appointment_id
    where a.group_id = v_current.group_id and i.service_id = s.id
  ) booked on true
  cross join lateral (select round(q.quantity * coalesce(booked.unit, s.price_usd), 2) as usd) t;
  if coalesce(jsonb_array_length(v_lines), 0) <> jsonb_array_length(p_items) then
    raise exception 'Una de las personas no hace el servicio elegido.' using errcode = 'P0001';
  end if;

  delete from agenda_items where appointment_id in (select id from agenda_appointments where group_id = v_current.group_id);
  if v_current.worker_id = any(v_workers) then
    delete from agenda_appointments where group_id = v_current.group_id and id <> p_id and worker_id <> all(v_workers);
  else
    delete from agenda_appointments where group_id = v_current.group_id and id <> p_id and (worker_id <> all(v_workers) or worker_id = v_workers[1]);
    update agenda_appointments set worker_id = v_workers[1], ends = starts + agenda_worker_minutes(v_workers[1]), shared = agenda_shares_slot(v_workers[1], array(select x.service_id from jsonb_to_recordset(v_lines) as x(worker_id uuid, service_id uuid) where x.worker_id = v_workers[1])) where id = p_id;
  end if;
  update agenda_appointments a set shared = agenda_shares_slot(a.worker_id, array(select x.service_id from jsonb_to_recordset(v_lines) as x(worker_id uuid, service_id uuid) where x.worker_id = a.worker_id)) where a.group_id = v_current.group_id;
  insert into agenda_appointments (group_id, worker_id, day, starts, ends, client_name, client_phone, status, created_at, shared)
  select v_current.group_id, w, v_current.day, v_current.starts, v_current.starts + agenda_worker_minutes(w), v_current.client_name, v_current.client_phone, v_current.status, v_current.created_at, agenda_shares_slot(w, array(select x.service_id from jsonb_to_recordset(v_lines) as x(worker_id uuid, service_id uuid) where x.worker_id = w))
  from unnest(v_workers) w
  where not exists (select 1 from agenda_appointments a where a.group_id = v_current.group_id and a.worker_id = w);

  insert into agenda_items (appointment_id, service_id, line_id, name, minutes, quantity, price_usd, is_split)
  select a.id, x.service_id, x.line_id, x.name, x.minutes, x.quantity, x.price_usd, x.is_split
  from jsonb_to_recordset(v_lines) as x(worker_id uuid, service_id uuid, line_id uuid, name text, minutes int, quantity int, price_usd numeric, is_split boolean)
  join agenda_appointments a on a.group_id = v_current.group_id and a.worker_id = x.worker_id;
end $$;

create or replace view public.agenda_client_visits with (security_invoker = true) as
with booked as (
  select group_id, min(client_key) as client_key, min(client_name) as client_name, min(client_phone) as client_phone,
    min(day) as day, min(starts) as starts, min(status) as status, min(visit_id::text)::uuid as visit_id
  from public.agenda_appointments group by group_id
), visits as (
  select b.*, false as from_diary,
    (select regexp_replace(string_agg(distinct w.name, ', '), ', ([^,]*)$', ' y \1') from public.agenda_appointments a join public.salon_workers w on w.id = a.worker_id where a.group_id = b.group_id) as worker_names,
    (select string_agg(distinct i.name, ' + ') from public.agenda_items i join public.agenda_appointments a on a.id = i.appointment_id where a.group_id = b.group_id) as services
  from booked b
  union all
  select s.id, s.client_key, s.client_name, s.client_phone, s.day, null, 'done', s.id, true,
    (select regexp_replace(string_agg(distinct w.name, ', '), ', ([^,]*)$', ' y \1') from public.salon_charges c join public.salon_lines l on l.id = c.line_id join public.salon_workers w on w.id = l.worker_id where c.visit_id = s.id),
    case when s.description like '% · %' then substr(s.description, strpos(s.description, ' · ') + 3) else s.description end
  from public.salon_visits s
  where s.client_key is not null and not exists (select 1 from public.agenda_appointments a where a.visit_id = s.id)
)
select v.group_id, v.client_key, v.client_name, v.client_phone, v.day, v.starts, v.status, v.worker_names, v.services,
  coalesce(charged.usd, 0) as charged_usd,
  coalesce(s.is_credit and s.settled_on is null, false) as is_owed,
  v.from_diary
from visits v
left join public.salon_visits s on s.id = v.visit_id
left join lateral (
  select round(sum(case when public.salon_currency(c.method) = 'USD' then c.amount else c.amount / d.rate end), 2) as usd
  from public.salon_charges c join public.salon_days d on d.day = s.day where c.visit_id = s.id
) charged on true;
