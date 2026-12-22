alter table public.salon_days add column is_custom boolean not null default false;

create or replace function public.salon_is_closed(p_day date)
returns boolean language sql stable set search_path = public as $$
  select exists (select 1 from salon_payroll where week_start = date_trunc('week', p_day)::date);
$$;

create or replace function public.salon_set_rate(p_day date, p_kind text, p_rate numeric, p_custom boolean, p_bcv_usd numeric, p_bcv_eur numeric)
returns void language plpgsql set search_path = public as $$
declare
  v_missing date;
begin
  perform salon_assert_open(p_day);

  insert into salon_days (day, rate_kind, rate, is_custom, bcv_usd, bcv_eur)
  values (p_day, p_kind, p_rate, p_custom, p_bcv_usd, p_bcv_eur)
  on conflict (day) do update set
    rate_kind = excluded.rate_kind,
    rate = excluded.rate,
    is_custom = excluded.is_custom,
    bcv_usd = coalesce(excluded.bcv_usd, salon_days.bcv_usd),
    bcv_eur = coalesce(excluded.bcv_eur, salon_days.bcv_eur);

  if not p_custom then
    select min(day) into v_missing from salon_days
    where day <> p_day and not salon_is_closed(day)
      and (case p_kind when 'USD' then bcv_usd else bcv_eur end) is null;
    if v_missing is not null then
      raise exception 'Falta la tasa BCV del %. Inténtalo de nuevo en unos minutos.', to_char(v_missing, 'DD/MM/YYYY') using errcode = 'P0001';
    end if;
  end if;

  update salon_days set
    rate_kind = p_kind,
    is_custom = p_custom,
    rate = case when p_custom then p_rate when p_kind = 'USD' then bcv_usd else bcv_eur end
  where day <> p_day and not salon_is_closed(day);
end $$;

revoke execute on function public.salon_is_closed(date) from public, anon;
revoke execute on function public.salon_set_rate(date, text, numeric, boolean, numeric, numeric) from public, anon;
grant execute on function public.salon_is_closed(date) to authenticated;
grant execute on function public.salon_set_rate(date, text, numeric, boolean, numeric, numeric) to authenticated;

-- Rates edited before this column existed are recognised by differing from the BCV rate of their day.
update public.salon_days set is_custom = true
where rate <> (case rate_kind when 'USD' then bcv_usd else bcv_eur end) and not public.salon_is_closed(day);

update public.salon_days d set rate_kind = latest.rate_kind, rate = latest.rate, is_custom = true
from (select rate_kind, rate, is_custom from public.salon_days order by day desc limit 1) latest
where latest.is_custom and not public.salon_is_closed(d.day);
