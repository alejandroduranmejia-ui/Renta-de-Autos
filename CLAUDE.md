# Renta de Vehículos entre Particulares

Marketplace de dos lados que conecta arrendadores de vehículos con arrendatarios en una misma ciudad.

## Commands

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Dev server | `pnpm dev` — http://localhost:3000 |
| Build | `pnpm build` |
| Typecheck (web) | `pnpm typecheck` |
| Typecheck (app) | `cd mobile && npm run typecheck` — gestor y gate propios (`mobile/CLAUDE.md`) |
| Lint / format | `pnpm exec biome ci .` · `pnpm exec biome check --write .` |
| Unit/integration tests | `pnpm test` · un archivo: `pnpm test tests/path/to/file.test.ts` |
| E2E | `pnpm exec playwright test` |
| DB migrar | `pnpm db:migrate` |
| DB generar migración | `pnpm db:generate` |
| DB seed | `pnpm db:seed` |
| DB local | `supabase start` / `supabase stop` |

**Gate:** `pnpm typecheck && pnpm exec biome ci . && pnpm test` debe pasar antes de marcar
cualquier tarea como hecha.

**Dos proyectos de TypeScript, y no se mezclan (2026-08-17).** El `tsconfig.json` de la raíz excluye
`mobile/`, y la app se comprueba aparte con su propio gate. No es una preferencia de estilo: son
dos runtimes con globales incompatibles. Cuando el tsconfig de la raíz barría `mobile/` con su
`include: ["**/*.ts"]`, pasaban dos cosas a la vez —

1. El alias `@/*` de la raíz apunta a `./src/*` (la web), así que **todos** los `@/lib/api`,
   `@/theme` y `@/lib/supabase` de la app fallaban al resolver: 53 errores fantasma.
2. Los tipos de React Native declaran un `FormData` global que pisa el del DOM, y eso rompía
   `src/server/api/upload.ts` — un archivo de la web, sin ninguna relación con la app.

Los 57 errores eran cero problemas reales: el `tsc` de `mobile/` da 0 y el de la web da 0. Pero
`next build` **sí** corre el chequeo de tipos y fallaba, así que el despliegue a Vercel llevaba roto
desde que entró `mobile/`.

La app **no** se cuelga del `typecheck` de la web: vive fuera del workspace de pnpm y con su propio
npm a propósito (`mobile/CLAUDE.md`), así que se comprueba con su gate, y el CI lo corre como paso
aparte con `npm ci && npm run typecheck`. Encadenarlo al script de la web haría que el gate del
sitio fallara solo porque alguien no instaló las dependencias de la app. Si algún día hace falta un
comando único, ha de ser un tsconfig raíz con `references`, nunca devolver `mobile/` al `include`
de la web.

Runtime pinneado en `.nvmrc` (Node 24). Versiones de dependencias en `pnpm-lock.yaml` — léelo, nunca
adivines una.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS + shadcn/ui · Postgres vía Supabase · Drizzle ORM ·
Supabase Auth · Stripe Connect · Supabase Realtime (chat) · Resend (email) · Sentry · Vercel.

## Architecture

**Request path.** Navegador → Server Component (`src/app/vehiculos/[id]/page.tsx`) → función de
consulta en `src/server/*` → `src/lib/db/index.ts` → Postgres. Las mutaciones pasan por Server Actions
en el mismo árbol de `src/server/*`, nunca por un `fetch` de cliente a una ruta de API propia — las
únicas rutas de API reales son webhooks, el generador de URLs firmadas, y el cron.

**Boundaries.** Cruzar una de estas en la dirección equivocada rompe el build:

| Layer | May import from | Must never |
|---|---|---|
| `src/app/**` (rutas) | `components`, `server`, `lib` | Importar `db/` directamente |
| `src/components/**` | `lib`, otros componentes | Importar `server/` o `db/` |
| `src/server/**` | `db`, `lib` | Importar React o algo de `components/` — única excepción: `cache()` (ver nota abajo) |
| `src/lib/db/**` | nada interno | Importar `server/` |

**Excepción de la tabla de límites (2026-08-02).** `src/server/vehicles/queries.ts` importa `cache`
de React. Es la única importación de React permitida en `src/server/**`, y existe porque una página
con `generateMetadata` ejecuta su consulta **dos veces por petición** (una para la metadata, otra
para el componente), lo que duplicaba las consultas de la ficha y contribuyó al incidente de
conexiones agotadas de ese día. `cache()` no necesita el request context de Next.js para
importarse, así que no rompe los tests de Vitest — que es lo que la regla protege. No se extiende a
`service.ts` ni a `mutations.ts`.

**Where things live.**

| Concern | Single source of truth |
|---|---|
| Esquema de DB | `src/lib/db/schema.ts` — cambia aquí, luego `pnpm db:generate && pnpm db:migrate` |
| Acceso a env | `src/lib/env.ts` — validado al arrancar; nunca leer `process.env` en otro lugar |
| Tokens de diseño | `src/app/globals.css` — sin hex ni px crudos en componentes |
| Sesión de auth | `src/server/auth/session.ts` → `getSession()`, usado en todas partes |
| Autorización | `src/server/auth/guards.ts` → `requireUser()`, `requireAdmin()` — llamado en cada Server Action, no solo en el layout |

## Code rules

1. **Un componente por archivo. Máximo 300 líneas.** Más largo significa que debe dividirse.
2. **Alias de ruta `@/` → `src/`.** Sin `../../..`.
3. **Server-first.** Los componentes son Server Components por defecto. `"use client"` solo para
   estado, efectos, o manejadores de eventos — en la hoja más pequeña, nunca en un layout.
4. **Sin archivos barrel.** Importa del módulo fuente; `index.ts` de solo re-exportación rompe el
   tree-shaking.
5. **Valida en el borde.** Cada Server Action y route handler parsea su entrada con Zod antes de tocar
   lógica de negocio. Ningún input sin validar llega a `src/server/`.
6. **Toda mutación real vive en `src/server/<dominio>/service.ts`, como función pura sin `cookies()`/
   `headers()`, que recibe un actor ya resuelto.** El archivo `mutations.ts` (con `"use server"`) es
   solo el wrapper: resuelve el actor vía `requireUser()`/`requireAdmin()`, parsea el `FormData`, y
   delega. Esto es lo que hace la lógica testeable con Vitest — un test no tiene el request context
   de Next.js que `cookies()` necesita (verificado en vivo: llamar una Server Action directo desde
   un test de Vitest revienta ahí, no en la lógica de negocio).
7. **Autoriza después de validar, antes de trabajar.** `requireUser()`/`requireAdmin()` primero, luego
   la verificación específica del recurso — y repítela dentro de `service.ts` como segunda capa,
   nunca confiando en que el wrapper fue la única verificación. Cruzar el límite de otro usuario
   devuelve 404, nunca 403.
8. **Montos en centavos, siempre enteros.** Ni un `float` para dinero en todo el repo.
9. **Los webhooks de Stripe vuelven a consultar la API** antes de escribir estado — nunca confían en el
   payload del evento.
10. **Sin dependencia nueva sin una razón en el mensaje de commit.** Revisa la librería estándar o una
   dependencia existente primero.

## Design system

Tokens definidos una vez en `src/app/globals.css`. Los componentes solo referencian nombres de token.

| Role | Value (light) | Value (dark) | Used for |
|---|---|---|---|
| Primary | `#0071e3` | `#2997ff` | Botones primarios, enlaces, anillo de foco |
| Background | `#ffffff` | `#000000` | Fondo de página |
| Surface | `#ffffff` | `#1c1c1e` | Tarjetas, paneles |
| Border | `#e4e4e7` | `#424245` | Divisores, bordes de input |
| Muted | `#f5f5f7` | `#1c1c1e` | Fondos de foto ausente, estados hover |
| Text | `#1d1d1f` | `#f5f5f7` | Cuerpo |
| Muted text | `#6e6e73` | `#86868b` | Texto secundario |
| Destructive | `#d70015` | `#ff453a` | Errores, rechazo |
| Success | `#1d7a46` | `#30d158` | Confirmaciones |

- **Tipografía:** `-apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif` — stack del
  sistema, sin descarga de fuente por red.
- **Escala:** 12 / 14 / 16 / 20 / 24 / 32 / 40px para UI general; los momentos "hero" (portada,
  encabezado de una página de detalle) pueden llevar tipografía `Display` a mayor escala aún
  (hasta ~64px en desktop) para dar impacto visual — decisión del 2026-08-01, ver nota abajo.
- **Espaciado:** base 4px — 4, 8, 12, 16, 24, 32, 48, 64, 96. Sin valores arbitrarios.
- **Radio:** 12px inputs/botones, 20px tarjetas, full (`9999px`) avatares/pills.
- **Superficies:** toda tarjeta usa la clase `.surface` de `globals.css` — nunca se repite
  `rounded-2xl border border-border bg-card` en un componente. En claro la separación la da la
  sombra (`--shadow-raised`), porque `--card` es blanco igual que el fondo; en oscuro una sombra no
  se ve sobre negro, así que `.surface` la anula y manda el borde. Decisión del 2026-08-07
  ("dirección B"): una tarjeta gris sobre fondo blanco se lee hundida, una blanca elevada se lee
  como un objeto.
- **Elevación:** `0 1px 2px rgba(0,0,0,.04)` reposo, `0 8px 24px rgba(0,0,0,.08)` flotante; hover
  en tarjetas puede subir un nivel de elevación con una transición suave.
- **Movimiento:** 200-250ms, `cubic-bezier(.4,0,.2,1)`. Solo `transform`/`opacity`. Respeta
  `prefers-reduced-motion`.
- **Layout:** ancho máximo 1120px (6xl en las páginas nuevas de descubrimiento); breakpoints
  480/768/1024/1280px; mobile-first.

**Nota (2026-08-01):** la regla original "nada de gradientes decorativos, nada de iconografía
ilustrativa" (blueprint.md §7) se relaja a pedido explícito del dueño del producto tras ver el
resultado en producción — lo sintió demasiado plano para convencer a un usuario nuevo. Se permite
un degradado sutil de marca (blobs difuminados en `--primary`) en secciones "hero" puntuales, y
tipografía de mayor escala en esos mismos momentos. Sigue sin haber iconografía ilustrativa fuera
de `lucide-react`, y el resto del sistema (colores, radios, un solo acento azul) no cambia.

## Deployment

**El cron corre una vez al día (`0 7 * * *`) porque el plan de Vercel es Hobby, que no admite más.**
Un `*/15 * * * *` hace que Vercel **rechace el despliegue completo** — no es una degradación
silenciosa, el build falla. Eso dejó la auditoría de seguridad del 2026-08-08 sin desplegar durante
horas, y el fallo era invisible porque el filtro de estado del panel ocultaba los despliegues en
error.

Que corra a diario es aceptable: la limpieza que de verdad protege al usuario es la liberación
oportunista de `releaseExpiredHoldsForVehicle`, que se ejecuta dentro de `createBookingCore` en
cada intento de reserva. El cron solo barre lo que quede. Si el proyecto pasa a Pro, subir a
`*/15` vale la pena.

`vercel.json` es JSON estricto: **no** admite claves de comentario tipo `_comment` dentro de
`crons`. Cualquier nota va aquí.

### Pagos desde la app (PaymentSheet nativo)

La web paga con **Checkout hospedado**; la app de iPhone con el **PaymentSheet nativo**. Son dos
caminos distintos hasta el mismo sitio, y comparten deliberadamente la escritura final
(`applyCheckoutCompletion`) para que no puedan divergir en montos ni en idempotencia.

Dos cosas hay que hacer en el dashboard de Stripe, y sin ellas el flujo móvil falla en silencio:

1. Copiar la **clave publicable** a `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
2. Añadir **`payment_intent.amount_capturable_updated`** a los eventos del destino de webhook.
   Con `capture_method: manual` ése es el evento que indica "el dinero ya está retenido";
   `payment_intent.succeeded` solo llegaría tras capturar, que aquí no ocurre.

Si falta el paso 2 el fallo es el peor posible y además silencioso: **se cobra de verdad y la
reserva se queda en `held` hasta expirar**, así que el usuario ve su dinero retenido y su reserva
perdida. Al probar con `stripe listen`, incluir ese evento explícitamente.

Nada de esto pasa por compras dentro de la app: rentar un vehículo es un servicio del mundo real y
la guideline 3.1.5(a) **prohíbe** el IAP en ese caso. Va escrito en las notas de revisión.

### Sign in with Apple (obligatorio para la App Store)

**No es opcional.** La guideline 4.8 se activa en cuanto la app ofrece un login de terceros —aquí,
Google— y exige ofrecer también una alternativa que limite la recolección al nombre y el correo,
permita ocultar el correo real y no rastree con fines publicitarios. Sin esto la app se rechaza
aunque todo lo demás esté perfecto. El botón, además, no puede aparecer **menos prominente** que el
de Google: por eso los dos viven juntos en `src/components/auth/oauth-buttons.tsx`, con Apple
primero y el mismo `variant`.

No hay variables de entorno: todo se configura en el panel. Pasos, una vez por entorno:

1. En el **Apple Developer Portal**: crear un App ID, un **Services ID** (será el `client_id` de la
   web) y una **clave privada `.p8`** con Sign in with Apple habilitado. Anotar Team ID y Key ID.
2. En el Services ID, registrar como *Return URL* la de Supabase:
   `https://<proyecto>.supabase.co/auth/v1/callback` — **no** la de esta app. El intercambio lo hace
   Supabase; nuestro `/auth/callback` solo recibe la redirección final con el `code`.
3. En **Supabase → Authentication → Providers → Apple**: pegar Services ID, Team ID, Key ID y el
   contenido del `.p8`.
4. **Para la app de iPhone**, añadir además el **bundle ID** a la lista de client IDs autorizados
   del mismo proveedor. El token que emite `expo-apple-authentication` viene firmado para el bundle,
   no para el Services ID de la web, y sin esto el login nativo falla con un error de audiencia que
   no dice nada útil.

**La trampa que cuesta tiempo:** Apple manda el nombre del usuario **solo en la primera
autorización**, y solo si la persona acepta compartirlo. No hay forma de volver a pedirlo. Por eso
`deriveDisplayName` (`src/server/auth/display-name.ts`) nunca cae al correo —`fullName` es público y
se ve en la ficha del anfitrión y en el chat— y por eso `/cuenta` deja corregir el nombre. Para
probar de nuevo el flujo de primera autorización hay que revocar la app en
*appleid.apple.com → Iniciar sesión con Apple*.

### Rol de base de datos de la aplicación (`app_user`)

La app **no debe** conectarse como `postgres`. En Supabase ese rol no es superusuario, pero tiene
CREATEROLE, CREATEDB, BYPASSRLS y es dueño de todas las tablas. Medido en local: con `postgres`,
una inyección SQL podía leer `auth.users` —los usuarios de Supabase y sus contraseñas cifradas—,
crear roles, borrar `audit_log` y leer `pg_authid`. Con `app_user` las cuatro cosas fallan.

La migración `0006` otorga los permisos pero **no crea el rol**: eso exige una contraseña, y una
contraseña no va en un archivo versionado. Si el rol no existe, la migración imprime un aviso y no
hace nada — así que es seguro desplegarla antes de crear el rol.

**Orden para un entorno nuevo (o para migrar producción):**

1. Genera una contraseña: `openssl rand -base64 32`
2. En el editor SQL de Supabase, con el rol `postgres`:
   ```sql
   create role app_user with login password '<la contraseña>' bypassrls;
   ```
3. Corre la migración (`pnpm db:migrate`, o desplegando: el build la ejecuta).
4. Cambia **solo `DATABASE_URL`** al nuevo usuario, conservando host, puerto y base:
   `postgresql://app_user:<contraseña>@<host>:<puerto>/postgres`
5. **`DIRECT_DATABASE_URL` NO se toca.** La usan las migraciones, que sí necesitan crear y alterar
   tablas — `app_user` no puede y el despliegue fallaría en el paso `pnpm db:migrate`.
6. Redespliega y comprueba `/api/health`: si responde `{"status":"ok"}`, el rol lee bien.

**Rollback:** devolver `DATABASE_URL` al valor anterior y redesplegar. El rol y sus permisos pueden
quedarse; no molestan.

`BYPASSRLS` es deliberado: la app autoriza en cada Server Action y usa una sola conexión
compartida, no una por usuario. Sin él, la política de `messages` —escrita para el rol
`authenticated` del navegador— dejaría al servidor sin poder leer ningún mensaje.

## Environment

| Variable | Required | Used by | Source |
|---|---|---|---|
| `DATABASE_URL` / `DIRECT_DATABASE_URL` | yes | `src/lib/db/index.ts` | Panel de Supabase |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | `src/server/auth/*` | Panel de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | `src/lib/storage.ts` | Panel de Supabase |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | yes | `src/server/payments/*` | Dashboard de Stripe |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | no | `src/server/payments/payment-intent.ts` | Dashboard de Stripe — **obligatoria para la app de iPhone**; sin ella `/api/v1/reservas/[id]/pago` responde 503 con el motivo |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | no | `src/app/api/webhooks/stripe/route.ts` | Dashboard de Stripe — solo si el destino de "Cuentas conectadas" está separado del de "Tu cuenta" |
| `RESEND_API_KEY` | yes | Envío de correo | Dashboard de Resend |
| `CRON_SECRET` | yes | `src/app/api/cron/*` | Generado, valor aleatorio |
| `SENTRY_DSN` | yes | Observabilidad | Dashboard de Sentry |

`.env.example` está versionado y se mantiene sincronizado. Los archivos `.env*` con valores reales
nunca se versionan.

## Rules

Convenciones diferidas — lee el archivo correspondiente antes de editar esa área:

| File | Applies to |
|---|---|
| `.claude/rules/database.md` | `src/lib/db/**`, `drizzle/**` |
| `.claude/rules/payments.md` | `src/server/payments/**`, `src/app/api/webhooks/**` |
| `.claude/rules/auth-authz.md` | `src/server/auth/**`, `src/server/**/mutations.ts` |

## Non-negotiable

1. Ninguna verificación de autorización corre después del trabajo — siempre antes.
2. Ningún documento de identidad o de vehículo se sirve desde un bucket público, ni una URL firmada
   dura más de 60 segundos.
3. Ningún webhook de Stripe se procesa sin verificar la firma contra el cuerpo crudo primero.
4. Nunca commitear secretos, `.env`, o output de build generado.
5. Nunca editar a mano archivos generados (migraciones de `drizzle/`, el cliente de Supabase).
6. Nunca marcar una tarea como hecha con un comando de gate en rojo.
