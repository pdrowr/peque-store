-- Emails listed in settings.admin_emails become admins automatically on first sign-in,
-- so the first administrator does not need a manual UPDATE on profiles.
insert into public.settings (key, value) values ('admin_emails', 'pdrowr@gmail.com,shildenys@gmail.com')
on conflict (key) do update set value = excluded.value;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_admins text;
  v_role text := 'customer';
begin
  select value into v_admins from public.settings where key = 'admin_emails';
  if v_admins is not null and lower(new.email) = any (
    select lower(trim(e)) from unnest(string_to_array(v_admins, ',')) as e
  ) then
    v_role := 'admin';
  end if;
  insert into public.profiles (id, email, role) values (new.id, new.email, v_role)
  on conflict (id) do update set email = excluded.email, role = greatest(public.profiles.role, excluded.role);
  return new;
end $$;

-- Promote any already-registered users listed in admin_emails.
update public.profiles p set role = 'admin'
where lower(p.email) = any (
  select lower(trim(e)) from unnest(string_to_array((select value from public.settings where key = 'admin_emails'), ',')) as e
);
