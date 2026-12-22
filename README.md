# Peque Shop · Tienda

Storefront de moda **LA MORE** con catálogo, página de producto, carrito, checkout por WhatsApp y panel de administración. Next.js 15 + Supabase, desplegable gratis en Vercel.

El diseño original (export de Claude Design) se conserva en `design/original.html` como referencia visual.

## Correr en local

```bash
npm install
npm run dev
```

Sin variables de entorno la tienda funciona con los datos de ejemplo (`lib/seed-data.ts`) y el admin muestra un aviso. Para conectar Supabase:

```bash
cp .env.example .env.local
```

y completa `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` desde *Project Settings → API* de tu proyecto.

## Configurar Supabase (una vez)

1. Crea un proyecto en [supabase.com](https://supabase.com) (región `South America (São Paulo)`).
2. En *SQL Editor* ejecuta, en orden, `supabase/migrations/20260911000001_init.sql` y `supabase/migrations/20260911000002_storage.sql`. Si usas la CLI: `supabase link` y `supabase db push`.
3. Carga los datos de ejemplo:
   ```bash
   npm run seed
   ```
4. En *Authentication → URL Configuration* agrega `http://localhost:3000/admin/auth/callback` y la URL de producción (`https://TU-APP.vercel.app/admin/auth/callback`) a *Redirect URLs*.
5. Ejecuta también `supabase/migrations/20260911000003_admin_emails.sql`. Los correos listados en el ajuste `admin_emails` quedan como administradores automáticamente al iniciar sesión por primera vez. Para agregar otro admin:
   ```sql
   update public.settings set value = 'uno@correo.cl,otro@correo.cl' where key = 'admin_emails';
   ```
   Si el usuario ya existía, además: `update public.profiles set role = 'admin' where email = 'otro@correo.cl';`
6. Ejecuta `supabase/migrations/20260911000005_optional_customer_fields.sql` y `supabase/migrations/20260911000006_usd_prices.sql`.
7. Ejecuta, en orden, `supabase/migrations/20261222000001_salon.sql`, `20261223000001_salon_single_rate.sql` y `20261223000002_salon_pending_visits.sql` (control del salón, ver más abajo).
8. Entra a `/admin/login`, pide el enlace mágico con tu correo y ábrelo.

## Desplegar en Vercel

Estado actual: el proyecto `peque-store` de Vercel despliega automáticamente cada push a `main` de `pdrowr/peque-store`, y la integración Supabase → Vercel mantiene sincronizadas las variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, entre otras). Producción: https://peque-store.vercel.app

Para reproducirlo desde cero:

1. Sube el repo a GitHub e impórtalo en [vercel.com/new](https://vercel.com/new). Framework: Next.js, sin cambios de build.
2. Instala la integración de Supabase desde el Marketplace de Vercel y vincula el proyecto de Supabase existente. Eso crea las variables de entorno.
3. Agrega `NEXT_PUBLIC_SITE_URL` con la URL final y redespliega.
4. Agrega la URL de producción a los *Redirect URLs* de Supabase Auth (paso 4 de arriba).

Para desarrollo local con la base real: `vercel env pull .env.local --environment=production`.

Plan Hobby de Vercel: solo uso no comercial. Plan Free de Supabase: el proyecto se pausa tras 7 días sin actividad y se reactiva desde el dashboard.

## Control del salón (`/admin/salon`)

Reemplaza el Excel semanal de Peque Nails: diario de clientas, gastos y caja, vales y nómina. Solo lo ven los administradores.

- **Equipo**: cada servicio de una persona (manos, pies…) es una columna del diario con su porcentaje. La dueña produce sin comisión.
- **Tasa**: BCV del día (dólar o euro) vía [DolarApi](https://ve.dolarapi.com), o una personalizada. La elección vale para todos los días sin cerrar en nómina y sigue vigente hasta que se cambie; las semanas cerradas conservan la suya.
- **Pendientes**: una clienta marcada como pendiente suma a la producción y a la comisión en la semana del servicio, pero entra en caja el día en que paga. La deuda se mide en $ a la tasa del servicio.
- **Caja**: el efectivo esperado parte del último conteo y suma o resta solo lo pagado en efectivo.
- **Nómina**: producción en $ × porcentaje − vales. Al cerrar la semana se registran los pagos y quedan bloqueados sus cobros, vales y tasas. Un saldo negativo se descuenta en la semana siguiente.

Los cálculos viven en `lib/salon/` y se prueban con `npm test`.

## Estructura

```
app/
  page.tsx                 catálogo (SSR, revalida cada 60 s)
  producto/[sku]/page.tsx  página de producto con metadata
  checkout/actions.ts      server action que guarda el pedido y arma el link de WhatsApp
  admin/
    login/                 acceso por magic link
    auth/                  callback y signout
    (panel)/               resumen, productos, categorías, promos, pedidos, ajustes
    actions.ts             server actions del admin (validación con Zod + chequeo de rol)
components/
  storefront/              componentes de la tienda
  admin/                   formularios y widgets del panel
lib/
  catalog.ts               carga del catálogo con fallback a seed
  seed-data.ts             datos de ejemplo
  supabase/                clientes (server, browser, service role, middleware)
  whatsapp.ts              mensaje del pedido
supabase/migrations/       esquema, RLS, función place_order, bucket de imágenes
scripts/seed.ts            carga inicial de datos
middleware.ts              protege /admin
```

## Cómo funciona el pedido

1. El cliente escribe su nombre y, si quiere, una nota. Teléfono y dirección se coordinan por WhatsApp.
2. `placeOrder` llama a la función Postgres `place_order`, que toma los precios desde la base, valida y descuenta stock, y guarda `orders` + `order_items` en una sola transacción.
3. Se abre WhatsApp al número configurado en *Ajustes* con el resumen del pedido. El pago se coordina por ese chat.
4. En `/admin/pedidos` se cambia el estado (pendiente → pagado → enviado → entregado).

No se capturan datos de tarjeta en ningún punto.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | servidor de desarrollo en `http://localhost:3000` |
| `npm run build` | build de producción |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run seed` | carga categorías, productos, promos y ajustes iniciales |
