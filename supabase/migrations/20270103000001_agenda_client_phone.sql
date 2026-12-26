create function public.agenda_set_phone(p_group uuid, p_phone text, p_whole_client boolean, p_join boolean default false)
returns void language plpgsql set search_path = public as $$
declare
  v_visit agenda_client_visits;
  v_owner text;
  v_old_note text;
  v_note text;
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

  if exists (select 1 from agenda_appointments where client_key = v_visit.client_key) then return; end if;
  delete from agenda_client_notes where client_key = v_visit.client_key returning note into v_old_note;
  if v_old_note is null then return; end if;
  select concat_ws(E'\n', (select note from agenda_client_notes where client_key = p_phone), v_old_note) into v_note;
  if length(v_note) > 1000 then
    raise exception 'Las notas de las dos fichas no caben juntas. Acorta una y vuelve a intentarlo.' using errcode = 'P0001';
  end if;
  insert into agenda_client_notes (client_key, note) values (p_phone, v_note)
  on conflict (client_key) do update set note = excluded.note, updated_at = now();
end $$;
revoke execute on function public.agenda_set_phone(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.agenda_set_phone(uuid, text, boolean, boolean) to authenticated;
