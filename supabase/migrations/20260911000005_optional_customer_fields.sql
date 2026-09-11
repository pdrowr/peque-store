-- The checkout only asks for a name and an optional note; phone and address are
-- agreed over WhatsApp after the order is placed.
alter table public.orders
  alter column email drop not null,
  alter column phone drop not null,
  alter column address drop not null,
  alter column city drop not null;
