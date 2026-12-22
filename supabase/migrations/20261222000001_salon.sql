create table public.salon_workers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  is_owner boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.salon_lines (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.salon_workers(id) on delete restrict,
  label text not null check (length(trim(label)) > 0),
  commission_pct numeric(5,2) not null default 40 check (commission_pct between 0 and 100),
  active boolean not null default true,
  sort_order int not null default 0
);

create table public.salon_days (
  day date primary key,
  rate_kind text not null check (rate_kind in ('USD', 'EUR')),
  rate numeric(14,4) not null check (rate > 0),
  bcv_usd numeric(14,4),
  bcv_eur numeric(14,4),
  counted_usd numeric(14,2) check (counted_usd >= 0),
  counted_ves numeric(14,2) check (counted_ves >= 0),
  updated_at timestamptz not null default now()
);
create trigger salon_days_updated_at before update on public.salon_days
  for each row execute function public.set_updated_at();

create or replace function public.salon_currency(p_method text)
returns text language sql immutable as $$
  select case p_method
    when 'efectivo_usd' then 'USD'
    when 'zelle' then 'USD'
    when 'efectivo_bs' then 'VES'
    when 'pago_movil' then 'VES'
    when 'punto' then 'VES'
  end;
$$;

create table public.salon_visits (
  id uuid primary key default gen_random_uuid(),
  day date not null references public.salon_days(day),
  description text not null check (length(trim(description)) > 0),
  created_at timestamptz not null default now()
);
create index salon_visits_day_idx on public.salon_visits(day);

create table public.salon_charges (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.salon_visits(id) on delete cascade,
  line_id uuid not null references public.salon_lines(id) on delete restrict,
  method text not null check (public.salon_currency(method) is not null),
  amount numeric(14,2) not null check (amount > 0)
);
create index salon_charges_visit_idx on public.salon_charges(visit_id);
create index salon_charges_line_idx on public.salon_charges(line_id);

create table public.salon_expenses (
  id uuid primary key default gen_random_uuid(),
  day date not null references public.salon_days(day),
  description text not null check (length(trim(description)) > 0),
  method text not null check (public.salon_currency(method) is not null),
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index salon_expenses_day_idx on public.salon_expenses(day);

create table public.salon_advances (
  id uuid primary key default gen_random_uuid(),
  day date not null references public.salon_days(day),
  worker_id uuid not null references public.salon_workers(id) on delete restrict,
  note text,
  method text not null check (public.salon_currency(method) is not null),
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index salon_advances_day_idx on public.salon_advances(day);

create table public.salon_payroll (
  week_start date not null check (extract(isodow from week_start) = 1),
  worker_id uuid not null references public.salon_workers(id) on delete restrict,
  worker_name text not null,
  detail jsonb not null,
  gross_usd numeric(14,2) not null,
  commission_usd numeric(14,2) not null,
  advances_usd numeric(14,2) not null,
  carry_usd numeric(14,2) not null check (carry_usd <= 0),
  net_usd numeric(14,2) not null check (net_usd = commission_usd - advances_usd + carry_usd),
  paid_on date not null references public.salon_days(day),
  pay_method text not null check (public.salon_currency(pay_method) is not null),
  paid_amount numeric(14,2) not null check (paid_amount >= 0),
  closed_at timestamptz not null default now(),
  primary key (week_start, worker_id)
);

-- ---------------------------------------------------------------
-- A closed payroll week freezes everything its amounts depend on.
-- ---------------------------------------------------------------
create or replace function public.salon_assert_open(p_day date)
returns void language plpgsql stable set search_path = public as $$
begin
  if exists (select 1 from salon_payroll where week_start = date_trunc('week', p_day)::date) then
    raise exception 'La semana del % ya está cerrada. Reábrela para modificarla.',
      to_char(date_trunc('week', p_day), 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
end $$;

create or replace function public.salon_lock_by_day()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op <> 'INSERT' then perform salon_assert_open(old.day); end if;
  if tg_op = 'DELETE' then return old; end if;
  perform salon_assert_open(new.day);
  return new;
end $$;

create or replace function public.salon_lock_charge()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op <> 'INSERT' then
    perform salon_assert_open(day) from salon_visits where id = old.visit_id;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  perform salon_assert_open(day) from salon_visits where id = new.visit_id;
  return new;
end $$;

create trigger salon_visits_lock before insert or update or delete on public.salon_visits
  for each row execute function public.salon_lock_by_day();
create trigger salon_advances_lock before insert or update or delete on public.salon_advances
  for each row execute function public.salon_lock_by_day();
create trigger salon_charges_lock before insert or update or delete on public.salon_charges
  for each row execute function public.salon_lock_charge();
create trigger salon_days_rate_lock before update on public.salon_days
  for each row when (old.rate is distinct from new.rate or old.rate_kind is distinct from new.rate_kind or old.day <> new.day)
  execute function public.salon_lock_by_day();

-- ---------------------------------------------------------------
-- Visit and its charges are saved in a single transaction.
-- ---------------------------------------------------------------
create or replace function public.salon_save_visit(p_id uuid, p_day date, p_description text, p_charges jsonb)
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into salon_visits (day, description) values (p_day, p_description) returning id into v_id;
  else
    update salon_visits set day = p_day, description = p_description where id = p_id returning id into v_id;
    if v_id is null then raise exception 'No se encontró el registro.' using errcode = 'P0001'; end if;
    delete from salon_charges where visit_id = v_id;
  end if;
  insert into salon_charges (visit_id, line_id, method, amount)
  select v_id, c.line_id, c.method, c.amount
  from jsonb_to_recordset(p_charges) as c(line_id uuid, method text, amount numeric);
  return v_id;
end $$;

-- ---------------------------------------------------------------
-- Cash flow
-- ---------------------------------------------------------------
create view public.salon_daily_flow with (security_invoker = true) as
select day, kind, method, public.salon_currency(method) as currency, sum(amount) as amount
from (
  select v.day, 'cobro' as kind, c.method, c.amount
    from public.salon_charges c join public.salon_visits v on v.id = c.visit_id
  union all select day, 'gasto', method, -amount from public.salon_expenses
  union all select day, 'vale', method, -amount from public.salon_advances
  union all select paid_on, 'nomina', pay_method, -paid_amount from public.salon_payroll where paid_amount > 0
) moves
group by day, kind, method;

create or replace function public.salon_opening_cash(p_day date)
returns table (usd numeric, ves numeric) language sql stable set search_path = public as $$
  with base_usd as (
    select day, counted_usd as amount from salon_days
    where day < p_day and counted_usd is not null order by day desc limit 1
  ), base_ves as (
    select day, counted_ves as amount from salon_days
    where day < p_day and counted_ves is not null order by day desc limit 1
  )
  select
    coalesce((select amount from base_usd), 0) + coalesce((
      select sum(amount) from salon_daily_flow
      where method = 'efectivo_usd' and day < p_day and day > coalesce((select day from base_usd), '-infinity')), 0),
    coalesce((select amount from base_ves), 0) + coalesce((
      select sum(amount) from salon_daily_flow
      where method = 'efectivo_bs' and day < p_day and day > coalesce((select day from base_ves), '-infinity')), 0);
$$;

-- ---------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['salon_workers', 'salon_lines', 'salon_days', 'salon_visits', 'salon_charges', 'salon_expenses', 'salon_advances', 'salon_payroll'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || ': admin only', t);
  end loop;
end $$;

revoke all on public.salon_daily_flow from anon;
grant select on public.salon_daily_flow to authenticated;
revoke execute on function public.salon_save_visit(uuid, date, text, jsonb) from public, anon;
revoke execute on function public.salon_opening_cash(date) from public, anon;
grant execute on function public.salon_save_visit(uuid, date, text, jsonb) to authenticated;
grant execute on function public.salon_opening_cash(date) to authenticated;
