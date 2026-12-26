alter table public.salon_workers add column visit_minutes int check (visit_minutes between 15 and 600);

create function public.agenda_worker_minutes(p_worker uuid)
returns int language sql stable set search_path = public as $$
  select coalesce((select visit_minutes from salon_workers where id = p_worker), (select visit_minutes from agenda_config))
$$;

-- Upcoming appointments take the new length too, so the hours they really fill stop being offered.
-- One that would run into the next appointment ends where that one starts.
create function public.agenda_set_worker_minutes(p_worker uuid, p_minutes int)
returns void language plpgsql set search_path = public as $$
declare
  v_minutes int;
begin
  perform pg_advisory_xact_lock(hashtext('agenda_book'));
  update salon_workers set visit_minutes = p_minutes where id = p_worker;
  if not found then raise exception 'No se encontró a esa persona.' using errcode = 'P0001'; end if;
  v_minutes := agenda_worker_minutes(p_worker);
  if exists (select 1 from agenda_config c, unnest(c.blocks) b where b + v_minutes > 1440) then
    raise exception 'Con esa duración, el último bloque terminaría después de la medianoche.' using errcode = 'P0001';
  end if;
  update agenda_appointments a
  set ends = least(a.starts + v_minutes, 1440, case when not a.shared then (
    select min(n.starts) from agenda_appointments n
    where n.worker_id = a.worker_id and n.day = a.day and n.id <> a.id and n.starts >= a.ends
      and n.status in ('pending', 'confirmed', 'done') and not n.shared
  ) end)
  where a.worker_id = p_worker and a.day >= (now() at time zone 'America/Caracas')::date and a.status in ('pending', 'confirmed');
end $$;

revoke execute on function public.agenda_worker_minutes(uuid), public.agenda_set_worker_minutes(uuid, int) from public, anon;
grant execute on function public.agenda_worker_minutes(uuid) to authenticated, service_role;
grant execute on function public.agenda_set_worker_minutes(uuid, int) to authenticated;

create or replace function public.agenda_book(p_worker uuid, p_day date, p_starts int, p_services uuid[], p_name text, p_phone text, p_status text, p_quantities jsonb default '{}', p_second_worker uuid default null, p_second_services uuid[] default '{}')
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
  v_first uuid;
  v_group uuid := gen_random_uuid();
  v_part record;
  v_found int;
  v_today date := (now() at time zone 'America/Caracas')::date;
begin
  if p_status not in ('pending', 'confirmed') then raise exception 'Estado inválido.' using errcode = 'P0001'; end if;

  if exists (select 1 from jsonb_each_text(p_quantities) q where q.value::int not between 1 and 20) then
    raise exception 'La cantidad debe estar entre 1 y 20.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('agenda_book'));
  if p_status = 'pending' then
    if (select count(distinct group_id) from agenda_appointments where status = 'pending' and day >= v_today and client_phone = p_phone) >= 2 then
      raise exception 'Ya tienes dos solicitudes esperando respuesta del salón.' using errcode = 'P0001';
    end if;
    if (select count(distinct group_id) from agenda_appointments where status = 'pending' and day >= v_today) >= 60 then
      raise exception 'El salón tiene muchas solicitudes por responder. Inténtalo más tarde.' using errcode = 'P0001';
    end if;
  end if;

  for v_part in
    select * from (values (1, p_worker, p_services), (2, p_second_worker, p_second_services)) as parts(position, worker, services)
    where worker is not null order by position
  loop
    select count(*) into v_found
    from agenda_services s
    join agenda_service_lines sl on sl.service_id = s.id
    join salon_lines l on l.id = sl.line_id
    where s.id = any(v_part.services) and s.active and l.active and l.worker_id = v_part.worker;
    if v_found = 0 or v_found <> cardinality(v_part.services) then
      raise exception 'Uno de los servicios ya no está disponible con esa persona.' using errcode = 'P0001';
    end if;

    insert into agenda_appointments (group_id, worker_id, day, starts, ends, client_name, client_phone, status, shared)
    values (v_group, v_part.worker, p_day, p_starts, p_starts + agenda_worker_minutes(v_part.worker), p_name, p_phone, p_status, agenda_shares_slot(v_part.worker, v_part.services)) returning id into v_id;

    insert into agenda_items (appointment_id, service_id, line_id, name, minutes, quantity, price_usd)
    select v_id, s.id, l.id, s.name || case when q.quantity > 1 then ' ×' || q.quantity else '' end, s.minutes, q.quantity, s.price_usd * q.quantity
    from agenda_services s
    join agenda_service_lines sl on sl.service_id = s.id
    join salon_lines l on l.id = sl.line_id
    cross join lateral (select case when s.per_unit then coalesce((p_quantities->>s.id::text)::int, 1) else 1 end as quantity) q
    where s.id = any(v_part.services) and l.worker_id = v_part.worker;
    v_first := coalesce(v_first, v_id);
  end loop;
  return v_first;
end $$;

create or replace function public.agenda_move(p_id uuid, p_worker uuid, p_day date, p_starts int)
returns void language plpgsql set search_path = public as $$
declare
  v_current agenda_appointments;
begin
  select * into v_current from agenda_appointments where id = p_id;
  perform 1 from agenda_appointments where group_id = v_current.group_id order by id for update;
  select * into v_current from agenda_appointments where id = p_id;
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
  update agenda_appointments
  set worker_id = case when id = p_id then p_worker else worker_id end,
    shared = case when id = p_id and p_worker <> worker_id then agenda_shares_slot(p_worker, array(select service_id from agenda_items where appointment_id = p_id)) else shared end,
    day = p_day, starts = p_starts,
    ends = case
      when day = p_day and starts = p_starts and (id <> p_id or p_worker = worker_id) then ends
      else p_starts + agenda_worker_minutes(case when id = p_id then p_worker else worker_id end)
    end
  where group_id = v_current.group_id;
end $$;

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
  if v_workers is null or cardinality(v_workers) > 2 then
    raise exception 'Elige una o dos personas para la cita.' using errcode = 'P0001';
  end if;

  -- Services that were already booked keep the price the client accepted.
  select jsonb_agg(jsonb_build_object('worker_id', x.worker_id, 'service_id', s.id, 'line_id', l.id, 'minutes', s.minutes, 'quantity', q.quantity,
    'name', s.name || case when q.quantity > 1 then ' ×' || q.quantity else '' end,
    'price_usd', round(q.quantity * coalesce(booked.unit, s.price_usd), 2)))
  into v_lines
  from jsonb_to_recordset(p_items) as x(service_id uuid, worker_id uuid, quantity int)
  join agenda_services s on s.id = x.service_id
  join agenda_service_lines sl on sl.service_id = s.id
  join salon_lines l on l.id = sl.line_id and l.worker_id = x.worker_id and l.active
  cross join lateral (select case when s.per_unit then coalesce(x.quantity, 1) else 1 end as quantity) q
  left join lateral (
    select i.price_usd / i.quantity as unit from agenda_items i join agenda_appointments a on a.id = i.appointment_id
    where a.group_id = v_current.group_id and i.service_id = s.id limit 1
  ) booked on true;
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

  insert into agenda_items (appointment_id, service_id, line_id, name, minutes, quantity, price_usd)
  select a.id, x.service_id, x.line_id, x.name, x.minutes, x.quantity, x.price_usd
  from jsonb_to_recordset(v_lines) as x(worker_id uuid, service_id uuid, line_id uuid, name text, minutes int, quantity int, price_usd numeric)
  join agenda_appointments a on a.group_id = v_current.group_id and a.worker_id = x.worker_id;
end $$;
