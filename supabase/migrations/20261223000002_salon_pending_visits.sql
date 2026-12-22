alter table public.salon_visits
  add column is_credit boolean not null default false,
  add column settled_on date references public.salon_days(day),
  add column settled_method text check (settled_method is null or public.salon_currency(settled_method) is not null),
  add column settled_amount numeric(14,2) check (settled_amount > 0),
  add constraint salon_visits_settlement_complete check (num_nonnulls(settled_on, settled_method, settled_amount) in (0, 3)),
  add constraint salon_visits_settlement_on_credit check (settled_on is null or (is_credit and settled_on >= day));
create index salon_visits_owed_idx on public.salon_visits(day) where is_credit and settled_on is null;
create index salon_visits_settled_idx on public.salon_visits(settled_on) where settled_on is not null;

-- Collecting a debt does not change payroll, so it stays possible after the week of the service is closed.
drop trigger salon_visits_lock on public.salon_visits;
create trigger salon_visits_lock before insert or delete on public.salon_visits
  for each row execute function public.salon_lock_by_day();
create trigger salon_visits_update_lock before update on public.salon_visits
  for each row when (old.day <> new.day or old.description <> new.description or old.is_credit <> new.is_credit)
  execute function public.salon_lock_by_day();

drop function public.salon_save_visit(uuid, date, text, jsonb);
create function public.salon_save_visit(p_id uuid, p_day date, p_description text, p_charges jsonb, p_is_credit boolean default false)
returns uuid language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into salon_visits (day, description, is_credit) values (p_day, p_description, p_is_credit) returning id into v_id;
  else
    if exists (select 1 from salon_visits where id = p_id and settled_on is not null) then
      raise exception 'Esta deuda ya se cobró. Deshaz el cobro para modificarla.' using errcode = 'P0001';
    end if;
    update salon_visits set day = p_day, description = p_description, is_credit = p_is_credit where id = p_id returning id into v_id;
    if v_id is null then raise exception 'No se encontró el registro.' using errcode = 'P0001'; end if;
    delete from salon_charges where visit_id = v_id;
  end if;
  insert into salon_charges (visit_id, line_id, method, amount)
  select v_id, c.line_id, c.method, c.amount
  from jsonb_to_recordset(p_charges) as c(line_id uuid, method text, amount numeric);
  return v_id;
end $$;
revoke execute on function public.salon_save_visit(uuid, date, text, jsonb, boolean) from public, anon;
grant execute on function public.salon_save_visit(uuid, date, text, jsonb, boolean) to authenticated;

create or replace view public.salon_daily_flow with (security_invoker = true) as
select day, kind, method, public.salon_currency(method) as currency, sum(amount) as amount
from (
  select v.day, 'cobro' as kind, c.method, c.amount
    from public.salon_charges c join public.salon_visits v on v.id = c.visit_id where not v.is_credit
  union all select settled_on, 'cobro', settled_method, settled_amount from public.salon_visits where settled_on is not null
  union all select day, 'gasto', method, -amount from public.salon_expenses
  union all select day, 'vale', method, -amount from public.salon_advances
  union all select paid_on, 'nomina', pay_method, -paid_amount from public.salon_payroll where paid_amount > 0
) moves
group by day, kind, method;
