# Plan: LA MORE en Vercel + Supabase

Objetivo: pasar el storefront estático a una app desplegada gratis en Vercel, con productos, categorías y promos gestionados desde una base de datos Supabase y un panel de administración protegido.

## Stack

| Capa | Elección | Por qué |
|---|---|---|
| Frontend + backend | Next.js 15 (App Router) | El JSX actual se porta casi sin cambios. Vercel lo despliega sin configuración. Server Actions y Route Handlers hacen de backend sin servidor aparte. |
| Base de datos | Supabase Postgres | Plan gratuito. Trae Auth, Storage y RLS listos. |
| Auth admin | Supabase Auth (magic link por email) | Sin passwords que gestionar. Un solo rol `admin`. |
| Imágenes | Supabase Storage (bucket `products`) | Hoy los productos usan line-art. Con Storage se pueden subir fotos reales desde el admin. |
| Hosting | Vercel Hobby | Gratis, HTTPS, previews por PR. |

Alternativa descartada: mantener el `index.html` y llamar a Supabase desde el cliente. Funciona para leer productos, pero el panel admin con auth, uploads y validación queda frágil sin capa servidor.

## Límites de los planes gratuitos

- **Vercel Hobby** es solo para uso no comercial. Si la tienda va a vender de verdad hay que pasar a Pro (USD 20/mes).
- **Supabase Free**: 500 MB de base, 1 GB de storage, 50 000 usuarios auth. El proyecto se pausa tras 7 días sin tráfico. Se reactiva a mano desde el dashboard o con un cron que haga ping.
- Sin límites prácticos para este catálogo (18 productos hoy).

## Modelo de datos

```sql
categories      id text pk, label text, icon_kind text, sort_order int, active bool
products        id uuid pk, sku text unique, name, brand, gender (women|men|unisex),
                category_id fk, icon_kind, price int (CLP), was int null, tone text,
                badge text null, colors text[], sizes text[], rating numeric,
                reviews int, stock int, description text, active bool,
                created_at, updated_at
product_images  id uuid pk, product_id fk, storage_path text, sort_order int
promos          id text pk, title, subtitle, tone text, accent text, active bool,
                grid_position int
orders          id uuid pk, number serial, customer_name, email, phone, address, city,
                subtotal int, shipping int, total int, status text, created_at
order_items     id uuid pk, order_id fk, product_id fk, name, color, size, qty int,
                unit_price int
profiles        id uuid pk (= auth.users.id), role text (admin|customer)
settings        key text pk, value text   (whatsapp_number, shipping_cost, free_shipping_from)
```

Decisiones:
- Precios en USD (`numeric(10,2)`). Decisión del 2026-09-11; el prototipo original usaba CLP.
- `colors` y `sizes` como arrays de texto. No hay stock por variante en el diseño actual, así que no se modela `variants`.
- `icon_kind` se mantiene para que los productos sin foto sigan mostrando el line-art actual.
- Los datos de tarjeta del checkout **no se guardan**. Ver fase 5.

RLS:
- `categories`, `products`, `promos`, `product_images`: lectura pública solo de filas `active = true`. Escritura solo si `profiles.role = 'admin'`.
- `orders`, `order_items`: inserción desde Server Action con service role. Lectura solo admin.
- Bucket `products`: lectura pública, subida solo admin.

## Fases

### Fase 0. Repo y base del proyecto
1. `git init`, repo en GitHub.
2. `npx create-next-app@latest la-more` con TypeScript, Tailwind desactivado (el CSS actual ya está escrito) y App Router.
3. Mover el CSS del `<style>` de `index.html` a `app/globals.css`. Poppins vía `next/font`.
4. Portar los componentes del HTML a `components/` (ProductCard, PromoBanner, ProductDetail, CartDrawer, Checkout, Confirm, SearchOverlay, App). Los iconos de `APPAREL_ICONS` van a `lib/icons.ts`.
5. Deploy inicial a Vercel con los datos todavía hardcodeados. Sirve para validar que el diseño quedó idéntico antes de tocar datos.

Entregable: la tienda actual corriendo en `*.vercel.app`.

### Fase 1. Supabase
1. Crear proyecto en supabase.com (región `sa-east-1`, São Paulo, la más cercana a Chile).
2. `supabase init` y `supabase link` en el repo. Migraciones en `supabase/migrations/`.
3. Migración 001: tablas, índices, RLS, trigger `updated_at`, trigger que crea `profiles` al registrarse un usuario.
4. Migración 002: bucket `products` y sus políticas.
5. Seed: script `scripts/seed.ts` que lee `PRODUCTS`, `CATEGORIES` y `PROMOS` del HTML original y los inserta. Se ejecuta una vez con service role.
6. Variables en `.env.local` y en Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (solo servidor).

Entregable: base poblada con los 18 productos, 7 categorías y 3 promos actuales.

### Fase 2. Storefront leyendo de la base
1. Clientes Supabase en `lib/supabase/server.ts` y `lib/supabase/client.ts` con `@supabase/ssr`.
2. `app/page.tsx` carga categorías, productos activos y promos en servidor. `revalidate = 60` para que el CDN de Vercel cachee y el admin refresque en un minuto.
3. `app/producto/[sku]/page.tsx` para la página de producto, con URL propia y metadata para SEO.
4. Filtros, orden y búsqueda siguen en cliente sobre la lista ya cargada, como hoy. Con 18 productos no hace falta paginar. Si el catálogo crece, la búsqueda pasa a `ilike` o full-text en Postgres.
5. Imágenes: si el producto tiene `product_images`, se muestran con `next/image`. Si no, cae al line-art.
6. Favoritos se guardan en `localStorage` (hoy se pierden al recargar).

Entregable: quitar `PRODUCTS`, `CATEGORIES` y `PROMOS` del código. Todo sale de Supabase.

### Fase 3. Panel de administración
Rutas bajo `app/admin/` con layout propio y `middleware.ts` que redirige a `/admin/login` si no hay sesión o el rol no es admin.

1. `/admin/login`: magic link. El primer admin se marca a mano con `update profiles set role='admin'`.
2. `/admin/productos`: tabla con búsqueda, filtro por categoría y toggle activo/inactivo. Botones crear, editar, duplicar.
3. `/admin/productos/[id]`: formulario con todos los campos. Colores y tallas como chips editables. Upload de imágenes al bucket con vista previa y reordenamiento.
4. `/admin/categorias`: CRUD con orden por drag o flechas. No se puede borrar una categoría con productos.
5. `/admin/promos`: CRUD con selector de color pastel y posición en el grid.
6. `/admin/pedidos`: listado con estado (pendiente, pagado, enviado, entregado, cancelado) y detalle.

Toda escritura va por Server Actions en `app/admin/actions.ts` con validación Zod y verificación de rol en servidor. Tras cada escritura, `revalidatePath('/')`.

Entregable: gestionar catálogo completo sin tocar código.

### Fase 4. Pedidos
1. El checkout actual escribe `orders` + `order_items` mediante Server Action al confirmar. Descuenta `stock` en la misma transacción (función Postgres `place_order`).
2. La página de confirmación muestra el número de pedido real.
3. Email de confirmación opcional con Resend (3 000 emails/mes gratis).

### Fase 5. Pago por WhatsApp
Decidido: se eliminan los campos de tarjeta. El checkout tiene un solo paso (datos de contacto y envío). Al confirmar:
1. Se guarda el pedido en `orders` con estado `pendiente`.
2. Se abre `https://wa.me/<numero>?text=...` con el resumen: número de pedido, productos (nombre, color, talla, cantidad, precio), total y datos de envío.
3. El número de WhatsApp de la tienda se configura en la tabla `settings` desde el admin.
El pago se coordina por WhatsApp. Si más adelante se quiere cobrar en línea, la vía es Mercado Pago Checkout Pro.

### Fase 6. Producción
1. Dominio propio en Vercel (opcional).
2. Confirmar `Site URL` y redirect URLs de Supabase Auth con el dominio final.
3. GitHub Actions o Vercel build hook que corra `supabase db push` en merge a `main`, para que las migraciones no se apliquen a mano.
4. Cron gratuito (Vercel Cron, 1 job diario en Hobby) que consulte `select 1` para evitar la pausa de Supabase.

## Estructura final

```
la-more/
├── app/
│   ├── page.tsx                 catálogo
│   ├── producto/[sku]/page.tsx
│   ├── checkout/
│   ├── admin/
│   │   ├── layout.tsx
│   │   ├── login/
│   │   ├── productos/
│   │   ├── categorias/
│   │   ├── promos/
│   │   ├── pedidos/
│   │   └── actions.ts
│   └── globals.css
├── components/
├── lib/
│   ├── supabase/{server,client}.ts
│   ├── icons.ts
│   └── types.ts                 generados con `supabase gen types`
├── supabase/
│   ├── migrations/
│   └── seed.sql
├── scripts/seed.ts
└── middleware.ts
```

## Orden sugerido y estimación

| Fase | Esfuerzo |
|---|---|
| 0. Next.js + deploy estático | 1 día |
| 1. Supabase, schema, seed | medio día |
| 2. Storefront desde la base | 1 día |
| 3. Admin | 2 a 3 días |
| 4. Pedidos | medio día |
| 6. Producción | medio día |

Cada fase deja algo desplegado y usable. Las fases 0 a 2 no cambian nada visible para el usuario final. Eso permite comparar contra el `index.html` original en cada paso.

## Decisiones tomadas (2026-09-11)

1. El checkout no pide tarjeta. Redirige a WhatsApp con el detalle del pedido.
2. El admin usa el mismo design system pastel de la tienda.
3. Los favoritos se guardan en `localStorage`. No hay login de clientes.
