alter table public.agenda_services
  add column is_addon boolean not null default false,
  add column per_unit boolean not null default false;

drop function public.agenda_save_service(uuid, text, text, int, numeric, boolean, uuid[]);
create function public.agenda_save_service(p_id uuid, p_name text, p_category text, p_minutes int, p_price_usd numeric, p_active boolean, p_lines uuid[], p_is_addon boolean default false, p_per_unit boolean default false)
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  if (select count(distinct worker_id) from salon_lines where id = any(p_lines)) <> cardinality(p_lines) then
    raise exception 'Cada persona solo puede tener una columna del Diario por servicio.' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into agenda_services (name, category, minutes, price_usd, active, is_addon, per_unit)
    values (p_name, p_category, p_minutes, p_price_usd, p_active, p_is_addon, p_per_unit) returning id into v_id;
  else
    update agenda_services set name = p_name, category = p_category, minutes = p_minutes, price_usd = p_price_usd, active = p_active, is_addon = p_is_addon, per_unit = p_per_unit
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'No se encontró el servicio.' using errcode = 'P0001'; end if;
    delete from agenda_service_lines where service_id = v_id;
  end if;
  insert into agenda_service_lines (service_id, line_id) select v_id, unnest(p_lines);
  return v_id;
end $$;

drop function public.agenda_book(uuid, date, int, uuid[], text, text, text);
create function public.agenda_book(p_worker uuid, p_day date, p_starts int, p_services uuid[], p_name text, p_phone text, p_status text, p_quantities jsonb default '{}')
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
  v_minutes int;
  v_found int;
  v_today date := (now() at time zone 'America/Caracas')::date;
begin
  if p_status not in ('pending', 'confirmed') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;

  if exists (select 1 from jsonb_each_text(p_quantities) q where q.value::int not between 1 and 20) then
    raise exception 'La cantidad debe estar entre 1 y 20.' using errcode = 'P0001';
  end if;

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
  select v_id, s.id, l.id, s.name || case when q.quantity > 1 then ' ×' || q.quantity else '' end, s.minutes, s.price_usd * q.quantity
  from agenda_services s
  join agenda_service_lines sl on sl.service_id = s.id
  join salon_lines l on l.id = sl.line_id
  cross join lateral (select case when s.per_unit then coalesce((p_quantities->>s.id::text)::int, 1) else 1 end as quantity) q
  where s.id = any(p_services) and l.worker_id = p_worker;
  return v_id;
end $$;

revoke execute on function public.agenda_save_service(uuid, text, text, int, numeric, boolean, uuid[], boolean, boolean) from public, anon;
revoke execute on function public.agenda_book(uuid, date, int, uuid[], text, text, text, jsonb) from public, anon;
grant execute on function public.agenda_save_service(uuid, text, text, int, numeric, boolean, uuid[], boolean, boolean) to authenticated;
grant execute on function public.agenda_book(uuid, date, int, uuid[], text, text, text, jsonb) to authenticated, service_role;
