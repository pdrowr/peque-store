create or replace function public.enforce_max_product_images()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.product_images where product_id = new.product_id) >= 3 then
    raise exception 'Máximo 3 imágenes por producto';
  end if;
  return new;
end $$;

drop trigger if exists product_images_max on public.product_images;
create trigger product_images_max before insert on public.product_images
  for each row execute function public.enforce_max_product_images();
