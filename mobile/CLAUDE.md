@AGENTS.md

# App de iPhone

Cliente nativo del marketplace. La web vive en el directorio padre; esto la consume por `/api/v1`.

## Commands

| Task | Command |
|---|---|
| Instalar | `npm install` |
| Arrancar | `npx expo start` |
| Typecheck | `npm run typecheck` |
| Bundle de iOS (verifica el grafo de módulos sin Xcode) | `npx expo export --platform ios` |

**Gate:** `npm run typecheck` y el bundle de iOS deben pasar antes de dar nada por hecho.

## Por qué está fuera del workspace de pnpm

Expo SDK 57 fija `react@19.2.3`; la web va en `19.2.8`. Meterlos en un solo `node_modules` es una
pelea de versiones garantizada, así que `mobile/` tiene su propio `package-lock.json` y npm.

El costo es que los tipos de las respuestas de la API se redeclaran en `src/lib/schemas.ts`. Nada
del compilador ata esos tipos con los del servidor: **la atadura son los tests de contrato** de
`tests/integration/api-v1.test.ts` en el proyecto web. Si cambias una respuesta de la API, cambia
los dos lados en el mismo commit.

## Arquitectura

```
src/lib/        env, cliente de API, cliente de Supabase, esquemas, formato
src/session/    proveedor de sesión (el guardián de rutas vive en app/_layout.tsx)
src/app/        rutas de expo-router
src/theme.ts    tokens de diseño, espejo de globals.css de la web
```

**Todo dato de negocio pasa por `/api/v1`.** Supabase se usa SOLO para autenticación y para
Realtime en el chat. Consultar Postgres directo desde la app dejaría fuera la autorización, el
filtro de contenido y los bloqueos que el servidor aplica — y confiaría solo en RLS.

**Las respuestas se parsean con Zod, nunca con `as`.** Un cast confía; un parse comprueba. Si el
servidor cambia un campo, la app falla en el borde nombrando el campo, no tres pantallas adentro.

## Decisiones que cuestan tiempo si se desconocen

**SecureStore trocea la sesión (`src/lib/secure-storage.ts`).** iOS limita cada valor del Keychain a
2048 bytes y una sesión de Supabase ocupa ~2600. Sin trocear, `setItemAsync` avisa por consola pero
**no lanza**: la sesión no se guarda, la app funciona toda la primera ejecución y expulsa al usuario
al siguiente arranque, sin error visible.

**`react-dom` va pinneado a 19.2.3 con `overrides`.** `expo-router` lo pide con un rango flotante
que resuelve a 19.2.8, y React y React DOM tienen que ir a la misma versión. Solo lo usa
`expo start --web`, que no es un objetivo aquí.

**`npm audit` reporta `image-size` y `uuid`.** Las dos son de tiempo de build —`metro` y el `xcode`
de `@expo/config-plugins`— y no llegan al bundle. `npm audit fix --force` rompería el pinning del
SDK. Revisar cuando Expo actualice.

**No se piden permisos de ubicación, contactos, micrófono ni notificaciones.** El modelo de datos no
tiene coordenadas, así que pedir ubicación sería un permiso sin uso — y eso es rechazo bajo la
guideline 5.1.1. Menos permisos es además menos que declarar en las nutrition labels.

## Requisitos que faltan para poder correr esto en un iPhone

1. **Xcode** (App Store, ~15 GB) y `sudo xcode-select -s /Applications/Xcode.app`. Con solo las
   Command Line Tools no hay simulador: se puede escribir y bundlear, no ejecutar.
2. **Cuenta de Apple Developer** para firmar, TestFlight y revisión.
3. En Supabase, añadir el **bundle ID** (`com.rentadevehiculos.app`) como client ID adicional del
   proveedor Apple: el token de `expo-apple-authentication` viene firmado para el bundle, no para el
   Service ID de la web, y sin eso el login falla con un error de audiencia que no dice nada útil.
