create function public.agenda_move_note(p_from text, p_to text)
returns void language plpgsql set search_path = public as $$
declare
  v_old_note text;
  v_note text;
begin
  if p_from = p_to or exists (select 1 from agenda_appointments where client_key = p_from) then return; end if;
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

  select client_name into v_owner from agenda_appointments where client_key = p_phone order by day desc, starts desc limit 1;
  if not p_join and lower(btrim(regexp_replace(v_owner, '\s+', ' ', 'g'))) <> lower(btrim(regexp_replace(v_visit.client_name, '\s+', ' ', 'g'))) then
    raise exception 'Ese número ya es de %. ¿Es la misma clienta?', v_owner using errcode = 'P0001';
  end if;

  update agenda_appointments set client_phone = p_phone
  where group_id = p_group or (p_whole_client and client_key = v_visit.client_key);
  perform agenda_move_note(v_visit.client_key, p_phone);
end $$;

create function public.agenda_rename_client(p_group uuid, p_name text, p_join boolean default false)
returns void language plpgsql set search_path = public as $$
declare
  v_key text;
  v_new_key text;
  v_twin text;
begin
  select client_key into v_key from agenda_appointments where group_id = p_group limit 1;
  if v_key is null then raise exception 'No se encontró la clienta.' using errcode = 'P0001'; end if;

  select a.client_name into v_twin from agenda_appointments a
  where a.client_phone is null and v_key like 'nombre:%' and a.client_key <> v_key
    and a.client_key = 'nombre:' || lower(btrim(regexp_replace(p_name, '\s+', ' ', 'g'))) limit 1;
  if v_twin is not null and not p_join then
    raise exception 'Ya hay una clienta llamada %. ¿Es la misma clienta?', v_twin using errcode = 'P0001';
  end if;

  update agenda_appointments set client_name = p_name where client_key = v_key;
  select client_key into v_new_key from agenda_appointments where group_id = p_group limit 1;
  perform agenda_move_note(v_key, v_new_key);
end $$;

-- What was charged lives in salon_visits, so deleting the appointments leaves the Diario and payroll untouched.
create function public.agenda_delete_client(p_group uuid)
returns void language plpgsql set search_path = public as $$
declare
  v_key text;
  v_next date;
begin
  select client_key into v_key from agenda_appointments where group_id = p_group limit 1;
  if v_key is null then raise exception 'No se encontró la clienta.' using errcode = 'P0001'; end if;
  perform 1 from agenda_appointments where client_key = v_key order by id for update;
  select min(day) into v_next from agenda_appointments
  where client_key = v_key and status in ('pending', 'confirmed') and day >= (now() at time zone 'America/Caracas')::date;
  if v_next is not null then
    raise exception 'Tiene una cita activa el %. Cancélala o recházala antes de eliminar a la clienta.', to_char(v_next, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  delete from agenda_appointments where client_key = v_key;
  delete from agenda_client_notes where client_key = v_key;
end $$;

revoke execute on function public.agenda_move_note(text, text), public.agenda_rename_client(uuid, text, boolean), public.agenda_delete_client(uuid) from public, anon;
grant execute on function public.agenda_move_note(text, text), public.agenda_rename_client(uuid, text, boolean), public.agenda_delete_client(uuid) to authenticated;
