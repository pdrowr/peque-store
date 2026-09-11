create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- Profiles & admin helper
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------
create table public.categories (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  label text not null,
  icon_kind text not null default 'tshirt',
  sort_order int not null default 0,
  active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  brand text not null default 'LA MORE',
  gender text not null default 'unisex' check (gender in ('women', 'men', 'unisex')),
  category_id text not null references public.categories(id) on update cascade,
  icon_kind text not null default 'tshirt',
  price int not null check (price >= 0),
  was int check (was is null or was >= 0),
  tone text not null default '#EFE9DD',
  badge text,
  colors text[] not null default '{}',
  sizes text[] not null default '{}',
  rating numeric(2,1) not null default 5.0 check (rating between 0 and 5),
  reviews int not null default 0,
  stock int not null default 0 check (stock >= 0),
  description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_active_idx on public.products(active);
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images(product_id);

create table public.promos (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  title text not null,
  subtitle text,
  bg text not null default '#E2D4F4',
  fg text not null default '#1E1C28',
  icon_kind text,
  bolts jsonb,
  grid_position int not null default 2,
  active boolean not null default true
);

create table public.settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
create trigger settings_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

insert into public.settings (key, value) values
  ('store_name', 'LA MORE'),
  ('whatsapp_number', '56912345678'),
  ('shipping_cost', '3990'),
  ('free_shipping_from', '40000');

-- ---------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number serial unique,
  customer_name text not null,
  email text not null,
  phone text not null,
  address text not null,
  city text not null,
  note text,
  subtotal int not null,
  shipping int not null,
  total int not null,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'pagado', 'enviado', 'entregado', 'cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_created_idx on public.orders(created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  sku text not null,
  color text not null default '',
  size text not null default '',
  qty int not null check (qty > 0),
  unit_price int not null
);
create index order_items_order_idx on public.order_items(order_id);

-- Places an order atomically: prices come from the products table, stock is
-- decremented, and shipping is computed from settings. Runs with the caller's
-- rights bypassed (security definer) so the storefront never needs insert
-- permission on orders.
create or replace function public.place_order(p_customer jsonb, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
  v_number int;
  v_subtotal int := 0;
  v_shipping int;
  v_free_from int;
  v_shipping_cost int;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty int;
  v_items jsonb := '[]'::jsonb;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  select value::int into v_shipping_cost from public.settings where key = 'shipping_cost';
  select value::int into v_free_from from public.settings where key = 'free_shipping_from';

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'qty')::int;
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and active for update;
    if not found then
      raise exception 'Producto no disponible';
    end if;
    if v_product.stock < v_qty then
      raise exception 'Sin stock suficiente para %', v_product.name;
    end if;
    v_subtotal := v_subtotal + v_product.price * v_qty;
    v_items := v_items || jsonb_build_object(
      'product_id', v_product.id,
      'name', v_product.name,
      'sku', v_product.sku,
      'color', coalesce(v_item->>'color', ''),
      'size', coalesce(v_item->>'size', ''),
      'qty', v_qty,
      'unit_price', v_product.price
    );
  end loop;

  v_shipping := case when v_subtotal >= coalesce(v_free_from, 0) then 0 else coalesce(v_shipping_cost, 0) end;

  insert into public.orders (customer_name, email, phone, address, city, note, subtotal, shipping, total)
  values (
    p_customer->>'name', p_customer->>'email', p_customer->>'phone',
    p_customer->>'address', p_customer->>'city', p_customer->>'note',
    v_subtotal, v_shipping, v_subtotal + v_shipping
  )
  returning id, number into v_order_id, v_number;

  insert into public.order_items (order_id, product_id, name, sku, color, size, qty, unit_price)
  select v_order_id, (i->>'product_id')::uuid, i->>'name', i->>'sku', i->>'color', i->>'size',
         (i->>'qty')::int, (i->>'unit_price')::int
  from jsonb_array_elements(v_items) i;

  update public.products p set stock = p.stock - (i->>'qty')::int
  from jsonb_array_elements(v_items) i
  where p.id = (i->>'product_id')::uuid;

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_number,
    'subtotal', v_subtotal,
    'shipping', v_shipping,
    'total', v_subtotal + v_shipping,
    'items', v_items
  );
end $$;

revoke all on function public.place_order(jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.promos enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "profiles: own or admin read" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: admin update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

create policy "categories: public read active" on public.categories
  for select using (active or public.is_admin());
create policy "categories: admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "products: public read active" on public.products
  for select using (active or public.is_admin());
create policy "products: admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_images: public read" on public.product_images
  for select using (true);
create policy "product_images: admin write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

create policy "promos: public read active" on public.promos
  for select using (active or public.is_admin());
create policy "promos: admin write" on public.promos
  for all using (public.is_admin()) with check (public.is_admin());

create policy "settings: public read" on public.settings
  for select using (true);
create policy "settings: admin write" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

create policy "orders: admin only" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
create policy "order_items: admin only" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());
