# Plataforma de Subastas TCG — Plan

Dark mode minimalista, sin marketing. La ruta `/` carga directo al dashboard con dos secciones: **Subastas Activas** y **Solicitudes de Búsqueda** (inversas).

## Stack y bases

- TanStack Start + Lovable Cloud (auth email/contraseña + Postgres + Storage).
- Admin inicial: `yugiohbo@hotmail.com` (rol asignado por trigger al registrarse ese email).
- Fuente: Inter (vía `@fontsource/inter`). Paleta dark neutra con acento verde para precios/tiempos.

## Modelo de datos (Lovable Cloud)

- `profiles(id, username, whatsapp, city, rating_avg, rating_count, banned)` — 1:1 con `auth.users`, trigger auto-crea fila vacía en signup.
- `user_roles(user_id, role)` + enum `app_role('admin','user')` + función `has_role()` security definer (según regla de roles).
- `auctions(id, seller_id, card_name, image_url, city, delivery_in_person, delivery_shipping, starting_price, current_price, current_bidder_id, ends_at, anti_sniper, status)` — `status`: active/ended/cancelled.
- `bids(id, auction_id, bidder_id, amount, created_at)` — historial privado (no expuesto públicamente).
- `search_requests(id, requester_id, card_name, image_url, city, delivery_in_person, delivery_shipping, max_price, lowest_offer, lowest_offer_id, ends_at, anti_sniper, status)`.
- `search_offers(id, request_id, offerer_id, amount, created_at)`.
- `reports(id, reporter_id, reported_user_id, auction_id, reason, status, created_at)`.
- `transactions(id, auction_id | request_id, winner_id, counterpart_id, final_price, completed_at)` — se crea al cerrar.

RLS resumida:
- `profiles`: cada usuario lee/edita el suyo; admin lee todo; el `whatsapp` de la contraparte se expone solo vía RPC `get_contact_for_transaction(tx_id)` que valida que el caller sea parte de la transacción cerrada.
- `auctions` / `search_requests`: SELECT público `TO anon, authenticated` de columnas seguras (sin IDs de pujadores); INSERT solo si `auth.uid()` tiene perfil completo (whatsapp + city); UPDATE solo dueño o server fn.
- `bids` / `search_offers`: INSERT authenticated con validación; SELECT solo el dueño de la subasta y el propio ofertante.
- `reports`: INSERT authenticated; SELECT solo admin.
- `transactions`: SELECT solo las 2 partes o admin.

## Flujo de usuario

1. **Signup / login** email+password.
2. **Perfil obligatorio**: al primer login, ruta `/perfil/completar` bloquea navegación hasta guardar `whatsapp` (validado: solo dígitos, formato Bolivia) + `city` + `username`. Middleware server-fn `requireCompleteProfile` verifica antes de pujar/publicar.
3. **Dashboard `/`** (público, SSR):
   - Toggle "Activas" / "Búsquedas".
   - Filtros: ciudad (La Paz, Cochabamba, Santa Cruz, Todas).
   - Grid de tarjetas: imagen, nombre, precio actual (o precio máx en inversas), contador regresivo live, chip ciudad, botón "Ver detalle".
4. **Detalle subasta `/subasta/$id`**:
   - Datos + contador + form "Ingresar puja" (monto > current_price).
   - "Historial de pujas": solo visible al dueño de la subasta (montos + timestamps, sin nombres); pujadores no ven nombres de otros.
   - **Anti-sniper**: si `anti_sniper=true` y `now > ends_at - 5min`, server fn extiende `ends_at += 10min`.
   - Contacto WhatsApp oculto durante subasta.
5. **Detalle búsqueda `/busqueda/$id`**: form "Ofrecer precio" (≤ max_price). El dueño ve **solo la oferta más baja** (monto, sin identidad). Misma regla anti-sniper opcional.
6. **Publicar `/publicar`**: tabs Subasta / Búsqueda. Campos comunes: imagen (upload a Storage o URL externa), nombre carta, ciudad, checkboxes "Entrega en persona" / "Envío", duración, checkbox "Activar anti-sniper (extiende 10min si hay actividad en los últimos 5min)".
7. **Cierre**: server fn `closeAuction`/`closeSearch` (llamado on-demand cuando alguien abre el detalle vencido, más cron `/api/public/cron/close-expired` con secret) marca `ended`, crea `transactions`.
8. **Post-cierre**: en detalle, ganador y vendedor ven botón único **"Abrir WhatsApp"** que llama RPC `get_contact_for_transaction` y abre `https://wa.me/<numero>` con mensaje pre-rellenado (nombre de carta + precio final).

## Panel Admin `/admin`

- Gate: layout `_authenticated/admin` + `beforeLoad` que llama server fn `requireAdmin` (has_role).
- Tabs: **Transacciones** (tabla con carta, monto, partes, fecha), **Reportes** (listado con acción resolver/descartar), **Usuarios** (buscar por email/username, botón banear → set `profiles.banned=true`; RLS bloquea INSERT en bids/auctions si banned).

## Rutas

```
src/routes/
  __root.tsx
  index.tsx                       dashboard (público)
  auth.tsx                        login/signup
  perfil.completar.tsx            gate de perfil
  subasta.$id.tsx                 detalle subasta directa
  busqueda.$id.tsx                detalle subasta inversa
  publicar.tsx                    (bajo _authenticated)
  _authenticated/
    route.tsx                     (integración maneja)
    mis-subastas.tsx
    admin.tsx                     panel admin
  api/public/cron/close-expired.ts
```

## Server functions clave

- `placeBid({ auctionId, amount })` — valida perfil completo, no baneado, monto > current, extiende anti-sniper.
- `placeOffer({ requestId, amount })` — análogo para inversas.
- `createAuction` / `createSearchRequest`.
- `closeAuction(id)` / `closeSearch(id)` — idempotente; crea `transactions`.
- `getContactForTransaction(txId)` — devuelve whatsapp de la contraparte solo a partes.
- `requireAdmin` middleware.

## Contadores y tiempo real

- Contador regresivo cliente con `setInterval` re-calculado desde `ends_at` (server truth).
- Refetch de puja/oferta actual via TanStack Query `invalidateQueries` tras `placeBid`/`placeOffer`.
- Cron `/api/public/cron/close-expired` (secret header) cierra subastas vencidas cada minuto.

## Estilo visual

- Fondo `#0a0a0b`, superficies `#141416`, borde `#26262a`, texto `#ededed`, muted `#8a8a8f`.
- Acento precio: `#22c55e` (verde). Acento tiempo crítico (<5min): `#f59e0b`.
- Sin hero, sin "sobre nosotros", sin footer marketing. Header mínimo: logo texto "TCG", nav (Dashboard / Publicar / Mis subastas / Admin si aplica) + estado sesión.
- Tarjetas densas, tipografía tabular para precios y tiempos.

## Entregables por orden

1. Habilitar Lovable Cloud, migración schema + RLS + trigger admin + trigger profiles.
2. Auth + gate de perfil completo.
3. Dashboard con filtros + tarjetas + contadores.
4. Flujo publicar (ambos tipos) con upload/URL.
5. Detalle subasta directa + pujas + anti-sniper.
6. Detalle búsqueda inversa + ofertas anónimas.
7. Cierre + botón WhatsApp post-cierre.
8. Panel admin (transacciones, reportes, banear).
9. Cron cierre automático.
