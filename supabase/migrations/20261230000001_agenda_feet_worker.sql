alter table public.agenda_config add column feet_worker_id uuid references public.salon_workers(id) on delete set null;
