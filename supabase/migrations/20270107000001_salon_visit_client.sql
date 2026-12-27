-- Only visits written by hand carry a client here; the ones that come from the agenda already have it in their appointment.
alter table public.salon_visits
  add column client_name text check (length(btrim(client_name)) between 2 and 80),
  add column client_phone text check (client_phone ~ '^[0-9]{10,15}$'),
  add column client_key text generated always as (
    case when client_name is not null then coalesce(client_phone, 'nombre:' || lower(btrim(regexp_replace(client_name, '\s+', ' ', 'g')))) end
  ) stored,
  add constraint salon_visits_phone_needs_client check (client_phone is null or client_name is not null);
create index salon_visits_client_idx on public.salon_visits(client_key) where client_key is not null;

drop function public.salon_save_visit(uuid, date, text, jsonb, boolean);
create function public.salon_save_visit(p_id uuid, p_day date, p_description text, p_charges jsonb, p_is_credit boolean default false, p_client_name text default null, p_client_phone text default null)
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into salon_visits (day, description, is_credit, client_name, client_phone)
    values (p_day, p_description, p_is_credit, p_client_name, p_client_phone) returning id into v_id;
  else
    if exists (select 1 from salon_visits where id = p_id and settled_on is not null) then
      raise exception 'Esta deuda ya se cobró. Deshaz el cobro para modificarla.' using errcode = 'P0001';
    end if;
    update salon_visits set day = p_day, description = p_description, is_credit = p_is_credit, client_name = p_client_name, client_phone = p_client_phone
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'No se encontró el registro.' using errcode = 'P0001'; end if;
    delete from salon_charges where visit_id = v_id;
  end if;
  insert into salon_charges (visit_id, line_id, method, amount)
  select v_id, c.line_id, c.method, c.amount
  from jsonb_to_recordset(p_charges) as c(line_id uuid, method text, amount numeric);
  return v_id;
end $$;
revoke execute on function public.salon_save_visit(uuid, date, text, jsonb, boolean, text, text) from public, anon;
grant execute on function public.salon_save_visit(uuid, date, text, jsonb, boolean, text, text) to authenticated;

create or replace view public.agenda_client_visits with (security_invoker = true) as
with booked as (
  select group_id, min(client_key) as client_key, min(client_name) as client_name, min(client_phone) as client_phone,
    min(day) as day, min(starts) as starts, min(status) as status, min(visit_id::text)::uuid as visit_id
  from public.agenda_appointments group by group_id
), visits as (
  select b.*, false as from_diary,
    (select string_agg(distinct w.name, ' y ') from public.agenda_appointments a join public.salon_workers w on w.id = a.worker_id where a.group_id = b.group_id) as worker_names,
    (select string_agg(i.name, ' + ' order by i.name) from public.agenda_items i join public.agenda_appointments a on a.id = i.appointment_id where a.group_id = b.group_id) as services
  from booked b
  union all
  select s.id, s.client_key, s.client_name, s.client_phone, s.day, null, 'done', s.id, true,
    (select string_agg(distinct w.name, ' y ') from public.salon_charges c join public.salon_lines l on l.id = c.line_id join public.salon_workers w on w.id = l.worker_id where c.visit_id = s.id),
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

create or replace function public.agenda_move_note(p_from text, p_to text)
returns void language plpgsql set search_path = public as $$
declare
  v_old_note text;
  v_note text;
begin
  if p_from = p_to or exists (select 1 from agenda_client_visits where client_key = p_from) then return; end if;
  delete from agenda_client_notes where client_key = p_from returning note into v_old_note;
  if v_old_note is null then return; end if;
  select concat_ws(E'\n', (select note from agenda_client_notes where client_key = p_to), v_old_note) into v_note;
  if length(v_note) > 1000 then
    raise exception 'Las notas de las dos fichas no caben juntas. Acorta una y vuelve a intentarlo.' using errcode = 'P0001';
  end if;
  insert into agenda_client_notes (client_key, note) values (p_to, v_note)
  on conflict (client_key) do update set note = excluded.note, updated_at = now();
end $$;

create or replace function public.agenda_set_phone(p_group uuid, p_phone text, p_whole_client boolean, p_join boolean default false)
returns void language plpgsql set search_path = public as $$
declare
  v_visit agenda_client_visits;
  v_owner text;
begin
  select * into v_visit from agenda_client_visits where group_id = p_group;
  if v_visit.group_id is null then raise exception 'No se encontró la cita.' using errcode = 'P0001'; end if;
  if v_visit.client_phone = p_phone then return; end if;

  select client_name into v_owner from agenda_client_visits where client_key = p_phone order by day desc, starts desc nulls last limit 1;
  if not p_join and lower(btrim(regexp_replace(v_owner, '\s+', ' ', 'g'))) <> lower(btrim(regexp_replace(v_visit.client_name, '\s+', ' ', 'g'))) then
    raise exception 'Ese número ya es de %. ¿Es la misma clienta?', v_owner using errcode = 'P0001';
  end if;

  update agenda_appointments set client_phone = p_phone
  where group_id = p_group or (p_whole_client and client_key = v_visit.client_key);
  update salon_visits set client_phone = p_phone
  where client_name is not null and (id = p_group or (p_whole_client and client_key = v_visit.client_key));
  perform agenda_move_note(v_visit.client_key, p_phone);
end $$;

create or replace function public.agenda_rename_client(p_group uuid, p_name text, p_join boolean default false)
returns void language plpgsql set search_path = public as $$
declare
  v_key text;
  v_new_key text;
  v_twin text;
begin
  select client_key into v_key from agenda_client_visits where group_id = p_group;
  if v_key is null then raise exception 'No se encontró la clienta.' using errcode = 'P0001'; end if;

  select v.client_name into v_twin from agenda_client_visits v
  where v.client_phone is null and v_key like 'nombre:%' and v.client_key <> v_key
    and v.client_key = 'nombre:' || lower(btrim(regexp_replace(p_name, '\s+', ' ', 'g'))) limit 1;
  if v_twin is not null and not p_join then
    raise exception 'Ya hay una clienta llamada %. ¿Es la misma clienta?', v_twin using errcode = 'P0001';
  end if;

  update agenda_appointments set client_name = p_name where client_key = v_key;
  update salon_visits set client_name = p_name where client_key = v_key;
  select client_key into v_new_key from agenda_client_visits where group_id = p_group;
  perform agenda_move_note(v_key, v_new_key);
end $$;

-- What was charged lives in salon_visits, so those rows only lose the link and the Diario and payroll stay untouched.
create or replace function public.agenda_delete_client(p_group uuid)
returns void language plpgsql set search_path = public as $$
declare
  v_key text;
  v_next date;
begin
  select client_key into v_key from agenda_client_visits where group_id = p_group;
  if v_key is null then raise exception 'No se encontró la clienta.' using errcode = 'P0001'; end if;
  perform 1 from agenda_appointments where client_key = v_key order by id for update;
  select min(day) into v_next from agenda_appointments
  where client_key = v_key and status in ('pending', 'confirmed') and day >= (now() at time zone 'America/Caracas')::date;
  if v_next is not null then
    raise exception 'Tiene una cita activa el %. Cancélala o recházala antes de eliminar a la clienta.', to_char(v_next, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  delete from agenda_appointments where client_key = v_key;
  update salon_visits set client_name = null, client_phone = null where client_key = v_key;
  delete from agenda_client_notes where client_key = v_key;
end $$;
