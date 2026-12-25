create table public.salon_cash_withdrawals (
  paid_through date primary key,
  day date not null references public.salon_days(day),
  usd numeric(14,2) not null,
  ves numeric(14,2) not null,
  prior_counted_usd numeric(14,2),
  prior_counted_ves numeric(14,2),
  created_at timestamptz not null default now()
);
create index salon_cash_withdrawals_day_idx on public.salon_cash_withdrawals(day);

alter table public.salon_cash_withdrawals enable row level security;
revoke all on public.salon_cash_withdrawals from anon;
grant select, insert, update, delete on public.salon_cash_withdrawals to authenticated;
create policy "salon_cash_withdrawals: admin only" on public.salon_cash_withdrawals
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.salon_opening_cash(p_day date)
returns table (usd numeric, ves numeric) language sql stable set search_path = public as $$
  with base_usd as (
    select day, counted_usd as amount from salon_days
    where day < p_day and counted_usd is not null order by day desc limit 1
  ), base_ves as (
    select day, counted_ves as amount from salon_days
    where day < p_day and counted_ves is not null order by day desc limit 1
  ), moves as (
    select day, method, amount from salon_daily_flow where method in ('efectivo_usd', 'efectivo_bs')
    union all select w.day, 'efectivo_usd', -w.usd from salon_cash_withdrawals w
    union all select w.day, 'efectivo_bs', -w.ves from salon_cash_withdrawals w
  )
  select
    coalesce((select amount from base_usd), 0) + coalesce((
      select sum(amount) from moves
      where method = 'efectivo_usd' and day < p_day and day > coalesce((select day from base_usd), '-infinity')), 0),
    coalesce((select amount from base_ves), 0) + coalesce((
      select sum(amount) from moves
      where method = 'efectivo_bs' and day < p_day and day > coalesce((select day from base_ves), '-infinity')), 0);
$$;

create function public.salon_close_payroll(p_rows jsonb, p_withdraw_cash boolean)
returns void language plpgsql set search_path = public as $$
declare
  v_through date;
  v_day date;
  v_counted salon_days%rowtype;
begin
  insert into salon_payroll (week_start, paid_through, worker_id, worker_name, detail, gross_usd, commission_usd, advances_usd, carry_usd, net_usd, paid_on, pay_method, paid_amount)
  select week_start, paid_through, worker_id, worker_name, detail, gross_usd, commission_usd, advances_usd, carry_usd, net_usd, paid_on, pay_method, paid_amount
  from jsonb_populate_recordset(null::salon_payroll, p_rows);

  if not p_withdraw_cash then return; end if;

  select paid_through, paid_on into strict v_through, v_day
  from jsonb_populate_recordset(null::salon_payroll, p_rows) limit 1;
  select * into strict v_counted from salon_days where day = v_day for update;

  -- That day's count was made before the withdrawal, so it can no longer be the starting point of the next day.
  update salon_days set counted_usd = null, counted_ves = null where day = v_day;

  insert into salon_cash_withdrawals (paid_through, day, usd, ves, prior_counted_usd, prior_counted_ves)
  select v_through, v_day, c.usd, c.ves, v_counted.counted_usd, v_counted.counted_ves
  from salon_opening_cash(v_day + 1) c;
end $$;

create function public.salon_undo_cash_withdrawal()
returns trigger language plpgsql set search_path = public as $$
declare
  v_undone salon_cash_withdrawals%rowtype;
begin
  if exists (select 1 from salon_payroll where paid_through = old.paid_through) then return null; end if;
  delete from salon_cash_withdrawals where paid_through = old.paid_through returning * into v_undone;
  if v_undone.day is not null then
    update salon_days set
      counted_usd = coalesce(counted_usd, v_undone.prior_counted_usd),
      counted_ves = coalesce(counted_ves, v_undone.prior_counted_ves)
    where day = v_undone.day;
  end if;
  return null;
end $$;
create trigger salon_payroll_undo_withdrawal after delete on public.salon_payroll
  for each row execute function public.salon_undo_cash_withdrawal();

revoke execute on function public.salon_close_payroll(jsonb, boolean) from public, anon;
grant execute on function public.salon_close_payroll(jsonb, boolean) to authenticated;
