-- Prices move from integer CLP to USD with cents.
alter table public.products
  alter column price type numeric(10,2) using price::numeric,
  alter column was type numeric(10,2) using was::numeric;
alter table public.orders
  alter column subtotal type numeric(10,2) using subtotal::numeric,
  alter column shipping type numeric(10,2) using shipping::numeric,
  alter column total type numeric(10,2) using total::numeric;
alter table public.order_items
  alter column unit_price type numeric(10,2) using unit_price::numeric;

update public.settings set value = '5' where key = 'shipping_cost' and value = '3990';
update public.settings set value = '50' where key = 'free_shipping_from' and value = '40000';

create or replace function public.place_order(p_customer jsonb, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
  v_number int;
  v_subtotal numeric(10,2) := 0;
  v_shipping numeric(10,2);
  v_free_from numeric(10,2);
  v_shipping_cost numeric(10,2);
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty int;
  v_items jsonb := '[]'::jsonb;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  select value::numeric into v_shipping_cost from public.settings where key = 'shipping_cost';
  select value::numeric into v_free_from from public.settings where key = 'free_shipping_from';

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
         (i->>'qty')::int, (i->>'unit_price')::numeric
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
