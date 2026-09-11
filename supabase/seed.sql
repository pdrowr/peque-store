-- Datos iniciales LA MORE / Peque Shop. Idempotente (upsert).

insert into public.categories (id, label, icon_kind, sort_order, active) values
  ('new', 'New In', 'tshirt', 0, true),
  ('clothing', 'Clothing', 'hoodie', 1, true),
  ('shoes', 'Shoes', 'sneaker', 2, true),
  ('accessories', 'Accessories', 'bag', 3, true),
  ('activewear', 'Activewear', 'cap', 4, true),
  ('gifts', 'Gifts & Living', 'watch', 5, true),
  ('inspiration', 'Inspiration', 'sunglasses', 6, true)
on conflict (id) do update set label = excluded.label, icon_kind = excluded.icon_kind, sort_order = excluded.sort_order, active = excluded.active;

insert into public.products (sku, name, brand, gender, category_id, icon_kind, price, was, tone, badge, colors, sizes, rating, reviews, stock, description, active) values
  ('LM-COAT-001', 'Parka acolchada Winter', 'LA MORE Studio', 'women', 'clothing', 'coat', 89900, 129900, '#E7DAF7', '-30%', array['#C9B8E8','#2A2A33','#E8C9B8']::text[], array['XS','S','M','L']::text[], 4.8, 212, 24, 'Parka acolchada con relleno reciclado, capucha desmontable y bolsillos térmicos. Pensada para fines de semana de invierno sin perder estilo.', true),
  ('LM-SNK-014', 'Zapatillas LXCON retro', 'Adidas Originals', 'men', 'shoes', 'sneaker', 74990, null, '#CFE9EC', 'Nuevo', array['#FFFFFF','#2A2A33','#3FB6C4']::text[], array['40','41','42','43','44']::text[], 4.6, 88, 12, 'Silueta retro running con suela voluminosa y detalles en malla. Comodidad todo el día con un look noventero.', true),
  ('LM-PNT-022', 'Jogger skinny light khaki', 'LA MORE Basics', 'men', 'clothing', 'joggers', 34990, 44990, '#E3E7D6', '-22%', array['#B9C29A','#2A2A33','#7A8B5A']::text[], array['S','M','L','XL']::text[], 4.4, 156, 40, 'Jogger de tiro medio en algodón orgánico, puños elásticos y caída entallada. El básico que combina con todo.', true),
  ('LM-ACC-031', 'Bufanda oversize lana', 'LA MORE Studio', 'unisex', 'accessories', 'scarf', 24990, null, '#F6D9C7', null, array['#E08A4B','#2A2A33','#C9B8E8']::text[], array['Única']::text[], 4.9, 64, 30, 'Bufanda oversize tejida en mezcla de lana suave, ideal para capas. On. Layers.', true),
  ('LM-SNK-008', 'Sneakers minimal cream', 'LA MORE Studio', 'women', 'shoes', 'shoe', 59990, null, '#EFE9DD', null, array['#EFE9DD','#FFFFFF','#2A2A33']::text[], array['36','37','38','39','40']::text[], 4.7, 143, 18, 'Zapatilla minimalista en cuero vegano color crema. Diseño limpio para el día a día.', true),
  ('LM-JKT-017', 'Chaqueta mostaza corduroy', 'LA MORE Studio', 'men', 'clothing', 'jacket', 69990, null, '#FBE7A8', 'Nuevo', array['#F2C14E','#2A2A33','#7A8B5A']::text[], array['S','M','L','XL']::text[], 4.5, 47, 9, 'Chaqueta en pana de algodón color mostaza, forro suave y corte regular. Layers. On. Layers.', true),
  ('LM-KNT-005', 'Sweater knit lavanda', 'LA MORE Knit', 'women', 'clothing', 'knit', 44990, 54990, '#E7DAF7', '-18%', array['#C9B8E8','#EFE9DD','#F4B8C9']::text[], array['XS','S','M','L']::text[], 4.8, 98, 22, 'Sweater de punto suave en tono lavanda, cuello redondo y caída relajada.', true),
  ('LM-ACC-040', 'Bolso tote canvas', 'LA MORE Basics', 'unisex', 'accessories', 'totebag', 19990, null, '#D8EAD9', null, array['#9DCBA0','#EFE9DD','#2A2A33']::text[], array['Única']::text[], 4.6, 271, 60, 'Tote de canvas resistente con asas reforzadas y bolsillo interior. El compañero diario.', true),
  ('LM-ACC-052', 'Gorro tejido beanie', 'LA MORE Knit', 'unisex', 'accessories', 'hat', 14990, null, '#F4B8C9', null, array['#F4B8C9','#2A2A33','#C9B8E8']::text[], array['Única']::text[], 4.7, 120, 45, 'Beanie de punto grueso con vuelta, calidez y estilo en una sola pieza.', true),
  ('LM-DRS-011', 'Vestido midi floral', 'LA MORE Studio', 'women', 'clothing', 'dress', 54990, null, '#FBE7A8', 'Nuevo', array['#F2C14E','#F4B8C9','#C9B8E8']::text[], array['XS','S','M','L']::text[], 4.5, 33, 14, 'Vestido midi de viscosa con estampado floral, mangas globo y cintura ajustable.', true),
  ('LM-ACT-003', 'Leggings active high-rise', 'LA MORE Active', 'women', 'activewear', 'pants', 29990, 39990, '#CFE9EC', '-25%', array['#2A2A33','#3FB6C4','#F4B8C9']::text[], array['XS','S','M','L']::text[], 4.9, 410, 55, 'Calza de tiro alto con tejido compresivo de secado rápido y bolsillo lateral.', true),
  ('LM-ACT-019', 'Hoodie tech grey', 'LA MORE Active', 'men', 'activewear', 'hoodie', 39990, null, '#E6E6EA', null, array['#9A9AA6','#2A2A33','#3FB6C4']::text[], array['S','M','L','XL']::text[], 4.6, 77, 28, 'Polerón técnico con felpa liviana, capucha forrada y puños elásticos.', true),
  ('LM-BOT-006', 'Botines chelsea negro', 'LA MORE Studio', 'women', 'shoes', 'boot', 84990, null, '#E6E6EA', null, array['#2A2A33','#7A5A3A','#EFE9DD']::text[], array['36','37','38','39','40']::text[], 4.7, 59, 11, 'Botín chelsea de cuero con elástico lateral y suela track. Clásico atemporal.', true),
  ('LM-ACC-061', 'Lentes de sol round', 'LA MORE Studio', 'unisex', 'accessories', 'sunglasses', 22990, null, '#FBE7A8', null, array['#2A2A33','#7A5A3A','#E08A4B']::text[], array['Única']::text[], 4.4, 41, 33, 'Lentes redondos con filtro UV400 y marco acetato. Detalle que define el look.', true),
  ('LM-ACC-070', 'Reloj análogo mesh', 'LA MORE Studio', 'unisex', 'accessories', 'watch', 64990, 79990, '#D8EAD9', '-19%', array['#9DCBA0','#2A2A33','#E08A4B']::text[], array['Única']::text[], 4.8, 28, 7, 'Reloj de pulsera con malla milanesa y caja delgada. Minimalismo en la muñeca.', true),
  ('LM-TEE-001', 'Polera básica orgánica', 'LA MORE Basics', 'unisex', 'clothing', 'tshirt', 12990, null, '#F6D9C7', null, array['#E08A4B','#FFFFFF','#2A2A33']::text[], array['XS','S','M','L','XL']::text[], 4.5, 503, 120, 'Polera de algodón orgánico 180g, cuello redondo y corte regular. El básico esencial.', true),
  ('LM-SHT-013', 'Camisa lino relajada', 'LA MORE Studio', 'men', 'clothing', 'shirt', 42990, null, '#CFE9EC', 'Nuevo', array['#A8D4DC','#EFE9DD','#2A2A33']::text[], array['S','M','L','XL']::text[], 4.6, 36, 19, 'Camisa de lino con caída fluida, ideal para climas templados y looks casuales.', true),
  ('LM-ACT-044', 'Gorra deportiva cap', 'LA MORE Active', 'unisex', 'activewear', 'cap', 16990, null, '#CFE9EC', null, array['#3FB6C4','#2A2A33','#F4B8C9']::text[], array['Única']::text[], 4.3, 64, 38, 'Gorra deportiva transpirable con cierre ajustable y visera curva.', true)
on conflict (sku) do update set name = excluded.name, brand = excluded.brand, gender = excluded.gender, category_id = excluded.category_id, icon_kind = excluded.icon_kind, price = excluded.price, was = excluded.was, tone = excluded.tone, badge = excluded.badge, colors = excluded.colors, sizes = excluded.sizes, rating = excluded.rating, reviews = excluded.reviews, stock = excluded.stock, description = excluded.description;

insert into public.promos (id, title, subtitle, bg, fg, icon_kind, bolts, grid_position, active) values
  ('big', 'GET UP TO 50% OFF', 'Liquidación de invierno', '#BDEAF2', '#0C5560', null, '[{"color":"#FF4D8D","style":{"width":54,"top":18,"left":24,"transform":"rotate(-8deg)"}},{"color":"#FFC93C","style":{"width":42,"top":90,"left":70,"transform":"rotate(12deg)"}},{"color":"#FFC93C","style":{"width":60,"top":30,"right":110,"transform":"rotate(6deg)"}},{"color":"#FF4D8D","style":{"width":34,"bottom":24,"right":60,"transform":"rotate(-14deg)"}}]'::jsonb, 2, true),
  ('winter', 'Winter Weekends', 'Keep it casual', '#E2D4F4', '#3D2A66', 'coat', null, 4, true),
  ('knit', 'New-In Knitwear', 'Layers. On. Layers.', '#FBE08A', '#6B5400', 'knit', null, 9, true),
  ('textures', 'New-Season Textures', 'Materiales que se sienten', '#F8C6DC', '#7A2A4E', 'scarf', null, 12, true)
on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, bg = excluded.bg, fg = excluded.fg, icon_kind = excluded.icon_kind, bolts = excluded.bolts, grid_position = excluded.grid_position, active = excluded.active;

insert into public.settings (key, value) values
  ('store_name', 'LA MORE'),
  ('whatsapp_number', '56912345678'),
  ('shipping_cost', '3990'),
  ('free_shipping_from', '40000')
on conflict (key) do update set value = excluded.value;
