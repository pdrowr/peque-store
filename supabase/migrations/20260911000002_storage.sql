insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "products bucket: public read" on storage.objects
  for select using (bucket_id = 'products');

create policy "products bucket: admin insert" on storage.objects
  for insert with check (bucket_id = 'products' and public.is_admin());

create policy "products bucket: admin update" on storage.objects
  for update using (bucket_id = 'products' and public.is_admin());

create policy "products bucket: admin delete" on storage.objects
  for delete using (bucket_id = 'products' and public.is_admin());
