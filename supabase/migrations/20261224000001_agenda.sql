create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

create table public.agenda_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  lead_hours int not null default 2 check (lead_hours between 0 and 168),
  horizon_days int not null default 15 check (horizon_days between 1 and 90)
);
insert into public.agenda_config default values;

create table public.agenda_services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  category text not null check (length(trim(category)) between 1 and 40),
  minutes int not null check (minutes between 5 and 600),
  price_usd numeric(10,2) not null check (price_usd > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.agenda_service_lines (
  service_id uuid not null references public.agenda_services(id) on delete cascade,
  line_id uuid not null references public.salon_lines(id) on delete cascade,
  primary key (service_id, line_id)
);
create index agenda_service_lines_line_idx on public.agenda_service_lines(line_id);

-- Shifts are stored as [[start, end], ...] in minutes since midnight. An empty list means the day is off.
create table public.agenda_hours (
  worker_id uuid not null references public.salon_workers(id) on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  shifts jsonb not null check (jsonb_typeof(shifts) = 'array'),
  primary key (worker_id, weekday)
);

-- Replaces the weekly shifts on one date, for one person or (without worker) for the whole salon.
create table public.agenda_exceptions (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  worker_id uuid references public.salon_workers(id) on delete cascade,
  shifts jsonb not null default '[]' check (jsonb_typeof(shifts) = 'array'),
  unique nulls not distinct (day, worker_id)
);

create table public.agenda_appointments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.salon_workers(id) on delete restrict,
  day date not null,
  starts int not null check (starts >= 0),
  ends int not null check (ends <= 1440),
  client_name text not null check (length(trim(client_name)) between 2 and 80),
  client_phone text check (client_phone ~ '^[0-9]{10,15}$'),
  status text not null check (status in ('pending', 'confirmed', 'done', 'rejected', 'cancelled')),
  visit_id uuid references public.salon_visits(id) on delete set null,
  created_at timestamptz not null default now(),
  check (starts < ends),
  constraint agenda_appointments_no_overlap exclude using gist (
    worker_id extensions.gist_uuid_ops with =,
    day extensions.gist_date_ops with =,
    int4range(starts, ends) with &&
  ) where (status in ('pending', 'confirmed', 'done'))
);
create index agenda_appointments_day_idx on public.agenda_appointments(day);
create index agenda_appointments_pending_idx on public.agenda_appointments(day) where status = 'pending';

create table public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.agenda_appointments(id) on delete cascade,
  service_id uuid references public.agenda_services(id) on delete set null,
  line_id uuid not null references public.salon_lines(id) on delete restrict,
  name text not null,
  minutes int not null,
  price_usd numeric(10,2) not null
);
create index agenda_items_appointment_idx on public.agenda_items(appointment_id);

create function public.agenda_save_service(p_id uuid, p_name text, p_category text, p_minutes int, p_price_usd numeric, p_active boolean, p_lines uuid[])
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  if (select count(distinct worker_id) from salon_lines where id = any(p_lines)) <> cardinality(p_lines) then
    raise exception 'Cada persona solo puede tener una columna del Diario por servicio.' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into agenda_services (name, category, minutes, price_usd, active)
    values (p_name, p_category, p_minutes, p_price_usd, p_active) returning id into v_id;
  else
    update agenda_services set name = p_name, category = p_category, minutes = p_minutes, price_usd = p_price_usd, active = p_active
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'No se encontró el servicio.' using errcode = 'P0001'; end if;
    delete from agenda_service_lines where service_id = v_id;
  end if;
  insert into agenda_service_lines (service_id, line_id) select v_id, unnest(p_lines);
  return v_id;
end $$;

create function public.agenda_book(p_worker uuid, p_day date, p_starts int, p_services uuid[], p_name text, p_phone text, p_status text)
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
  v_minutes int;
  v_found int;
  v_today date := (now() at time zone 'America/Caracas')::date;
begin
  if p_status not in ('pending', 'confirmed') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;

  if p_status = 'pending' then
    perform pg_advisory_xact_lock(hashtext('agenda_pending'));
    if (select count(*) from agenda_appointments where status = 'pending' and day >= v_today and client_phone = p_phone) >= 2 then
      raise exception 'Ya tienes dos solicitudes esperando respuesta del salón.' using errcode = 'P0001';
    end if;
    if (select count(*) from agenda_appointments where status = 'pending' and day >= v_today) >= 60 then
      raise exception 'El salón tiene muchas solicitudes por responder. Inténtalo más tarde.' using errcode = 'P0001';
    end if;
  end if;

  select count(*), sum(s.minutes) into v_found, v_minutes
  from agenda_services s
  join agenda_service_lines sl on sl.service_id = s.id
  join salon_lines l on l.id = sl.line_id
  where s.id = any(p_services) and s.active and l.active and l.worker_id = p_worker;
  if v_found = 0 or v_found <> cardinality(p_services) then
    raise exception 'Uno de los servicios ya no está disponible con esa persona.' using errcode = 'P0001';
  end if;

  insert into agenda_appointments (worker_id, day, starts, ends, client_name, client_phone, status)
  values (p_worker, p_day, p_starts, p_starts + v_minutes, p_name, p_phone, p_status) returning id into v_id;

  insert into agenda_items (appointment_id, service_id, line_id, name, minutes, price_usd)
  select v_id, s.id, l.id, s.name, s.minutes, s.price_usd
  from agenda_services s
  join agenda_service_lines sl on sl.service_id = s.id
  join salon_lines l on l.id = sl.line_id
  where s.id = any(p_services) and l.worker_id = p_worker;
  return v_id;
end $$;

create function public.agenda_move(p_id uuid, p_worker uuid, p_day date, p_starts int)
returns void language plpgsql set search_path = public as $$
declare
  v_current agenda_appointments;
begin
  select * into v_current from agenda_appointments where id = p_id for update;
  if v_current.id is null or v_current.status not in ('pending', 'confirmed') then
    raise exception 'Esta cita ya no se puede cambiar.' using errcode = 'P0001';
  end if;
  if p_worker <> v_current.worker_id then
    if exists (
      select 1 from agenda_items i where i.appointment_id = p_id and not exists (
        select 1 from agenda_service_lines sl join salon_lines l on l.id = sl.line_id
        where sl.service_id = i.service_id and l.worker_id = p_worker and l.active)
    ) then
      raise exception 'Esa persona no hace todos los servicios de la cita.' using errcode = 'P0001';
    end if;
    update agenda_items i set line_id = l.id
    from agenda_service_lines sl join salon_lines l on l.id = sl.line_id
    where i.appointment_id = p_id and sl.service_id = i.service_id and l.worker_id = p_worker and l.active;
  end if;
  update agenda_appointments set worker_id = p_worker, day = p_day, starts = p_starts, ends = p_starts + (v_current.ends - v_current.starts)
  where id = p_id;
end $$;

create function public.agenda_complete(p_id uuid, p_description text, p_charges jsonb, p_is_credit boolean)
returns void language plpgsql set search_path = public as $$
declare
  v_current agenda_appointments;
begin
  select * into v_current from agenda_appointments where id = p_id for update;
  if v_current.id is null or not (v_current.status = 'confirmed' or (v_current.status = 'done' and v_current.visit_id is null)) then
    raise exception 'Esta cita no se puede pasar al Diario.' using errcode = 'P0001';
  end if;
  update agenda_appointments
  set status = 'done', visit_id = salon_save_visit(null, v_current.day, p_description, p_charges, p_is_credit)
  where id = p_id;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['agenda_config', 'agenda_services', 'agenda_service_lines', 'agenda_hours', 'agenda_exceptions', 'agenda_appointments', 'agenda_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || ': admin only', t);
  end loop;
end $$;
grant select on public.salon_workers, public.salon_lines, public.salon_days to service_role;

revoke execute on function public.agenda_save_service(uuid, text, text, int, numeric, boolean, uuid[]) from public, anon;
revoke execute on function public.agenda_book(uuid, date, int, uuid[], text, text, text) from public, anon;
revoke execute on function public.agenda_move(uuid, uuid, date, int) from public, anon;
revoke execute on function public.agenda_complete(uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.agenda_save_service(uuid, text, text, int, numeric, boolean, uuid[]) to authenticated;
grant execute on function public.agenda_book(uuid, date, int, uuid[], text, text, text) to authenticated, service_role;
grant execute on function public.agenda_move(uuid, uuid, date, int) to authenticated;
grant execute on function public.agenda_complete(uuid, text, jsonb, boolean) to authenticated;
