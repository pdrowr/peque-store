alter table public.agenda_config
  add column blocks int[] not null default '{480,570,600,660,750,840,960,1050}',
  add column visit_minutes int not null default 90 check (visit_minutes between 15 and 600),
  add constraint agenda_config_blocks_in_day check (0 <= all (blocks) and 1440 > all (blocks));

alter table public.agenda_hours
  alter column shifts set default '[]',
  add column blocks int[] not null default '{}';
alter table public.agenda_exceptions
  add column blocks int[] not null default '{}';

-- A block survives when the previous time range included its start, closing time included.
update public.agenda_hours h set blocks = array(
  select b from public.agenda_config c, unnest(c.blocks) b
  where exists (select 1 from jsonb_array_elements(h.shifts) s where b between (s->>0)::int and (s->>1)::int)
  order by b
);
update public.agenda_exceptions e set blocks = array(
  select b from public.agenda_config c, unnest(c.blocks) b
  where exists (select 1 from jsonb_array_elements(e.shifts) s where b between (s->>0)::int and (s->>1)::int)
  order by b
);

create or replace function public.agenda_book(p_worker uuid, p_day date, p_starts int, p_services uuid[], p_name text, p_phone text, p_status text)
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

  select visit_minutes into v_minutes from agenda_config;
  select count(*) into v_found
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
