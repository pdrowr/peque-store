create table public.push_devices (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;
grant select, insert, update, delete on public.push_devices to authenticated;
grant select, delete on public.push_devices to service_role;
grant select on public.profiles to service_role;

-- A phone that changes accounts keeps its address, so another admin must be able to take the row over.
create policy "push_devices: admin only" on public.push_devices
  for all to authenticated using (public.is_admin()) with check (public.is_admin() and user_id = auth.uid());
