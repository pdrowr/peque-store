alter table public.salon_workers
  add column phone text check (phone ~ '^[0-9]{10,15}$');
