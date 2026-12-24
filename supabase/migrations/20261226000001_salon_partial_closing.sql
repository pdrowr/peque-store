alter table public.salon_payroll add column paid_through date;
update public.salon_payroll set paid_through = week_start + 6;
alter table public.salon_payroll
  alter column paid_through set not null,
  add constraint salon_payroll_paid_through_in_week check (paid_through between week_start and week_start + 6),
  drop constraint salon_payroll_pkey,
  add primary key (week_start, paid_through, worker_id);

create or replace function public.salon_is_closed(p_day date)
returns boolean language sql stable set search_path = public as $$
  select exists (
    select 1 from salon_payroll
    where week_start = date_trunc('week', p_day)::date and paid_through >= p_day
  );
$$;

create or replace function public.salon_assert_open(p_day date)
returns void language plpgsql stable set search_path = public as $$
begin
  if salon_is_closed(p_day) then
    raise exception 'La nómina del % ya está cerrada. Reábrela para modificar ese día.',
      to_char(p_day, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
end $$;
