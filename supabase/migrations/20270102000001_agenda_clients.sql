alter table public.agenda_appointments drop constraint agenda_appointments_status_check;
alter table public.agenda_appointments
  add constraint agenda_appointments_status_check check (status in ('pending', 'confirmed', 'done', 'rejected', 'cancelled', 'no_show')),
  add column reminded_at timestamptz,
  add column client_key text generated always as (
    coalesce(client_phone, 'nombre:' || lower(btrim(regexp_replace(client_name, '\s+', ' ', 'g'))))
  ) stored;
create index agenda_appointments_client_idx on public.agenda_appointments(client_key);

create function public.agenda_forget_reminder()
returns trigger language plpgsql set search_path = public as $$
begin
  new.reminded_at := null;
  return new;
end $$;
create trigger agenda_appointments_forget_reminder before update on public.agenda_appointments
  for each row when (old.day <> new.day or old.starts <> new.starts)
  execute function public.agenda_forget_reminder();

create table public.agenda_client_notes (
  client_key text primary key,
  note text not null check (length(btrim(note)) between 1 and 1000),
  updated_at timestamptz not null default now()
);
alter table public.agenda_client_notes enable row level security;
revoke all on public.agenda_client_notes from anon;
grant select, insert, update, delete on public.agenda_client_notes to authenticated;
create policy "agenda_client_notes: admin only" on public.agenda_client_notes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- A visit attended by two people is two appointments with one charge, so everything is counted per group_id.
create view public.agenda_client_visits with (security_invoker = true) as
with visits as (
  select group_id, min(client_key) as client_key, min(client_name) as client_name, min(client_phone) as client_phone,
    min(day) as day, min(starts) as starts, min(status) as status, min(visit_id::text)::uuid as visit_id
  from public.agenda_appointments group by group_id
)
select v.group_id, v.client_key, v.client_name, v.client_phone, v.day, v.starts, v.status,
  (select string_agg(distinct w.name, ' y ') from public.agenda_appointments a join public.salon_workers w on w.id = a.worker_id where a.group_id = v.group_id) as worker_names,
  (select string_agg(i.name, ' + ' order by i.name) from public.agenda_items i join public.agenda_appointments a on a.id = i.appointment_id where a.group_id = v.group_id) as services,
  coalesce(charged.usd, 0) as charged_usd,
  coalesce(s.is_credit and s.settled_on is null, false) as is_owed
from visits v
left join public.salon_visits s on s.id = v.visit_id
left join lateral (
  select round(sum(case when public.salon_currency(c.method) = 'USD' then c.amount else c.amount / d.rate end), 2) as usd
  from public.salon_charges c join public.salon_days d on d.day = s.day where c.visit_id = s.id
) charged on true;

create view public.agenda_clients with (security_invoker = true) as
select v.client_key,
  (array_agg(v.group_id order by v.day desc, v.starts desc))[1] as latest_group_id,
  (array_agg(v.client_name order by v.day desc, v.starts desc))[1] as client_name,
  min(v.client_phone) as client_phone,
  count(*) filter (where v.status = 'done')::int as visits,
  count(*) filter (where v.status = 'no_show')::int as no_shows,
  max(v.day) filter (where v.status = 'done') as last_visit,
  min(v.day) filter (where v.status in ('pending', 'confirmed') and v.day >= (now() at time zone 'America/Caracas')::date) as next_visit,
  coalesce(sum(v.charged_usd) filter (where not v.is_owed), 0) as spent_usd,
  coalesce(sum(v.charged_usd) filter (where v.is_owed), 0) as owed_usd,
  (select n.note from public.agenda_client_notes n where n.client_key = v.client_key) as note
from public.agenda_client_visits v
group by v.client_key
having bool_or(v.status <> 'rejected');

revoke all on public.agenda_client_visits, public.agenda_clients from anon;
grant select on public.agenda_client_visits, public.agenda_clients to authenticated;

create function public.agenda_client_alerts(p_day date)
returns table (group_id uuid, note text, no_shows int) language sql stable set search_path = public as $$
  select a.group_id,
    (select n.note from agenda_client_notes n where n.client_key = min(a.client_key)),
    (select count(distinct m.group_id)::int from agenda_appointments m where m.client_key = min(a.client_key) and m.status = 'no_show')
  from agenda_appointments a where a.day = p_day group by a.group_id;
$$;
revoke execute on function public.agenda_client_alerts(date) from public, anon;
grant execute on function public.agenda_client_alerts(date) to authenticated;
