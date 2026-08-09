import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { type ProvisionedUser, provisionUser } from "@/server/auth/provision";
import { assertNotSuspended } from "@/server/auth/suspension";

// Resolución del actor para la API de la app de iPhone.
//
// La web resuelve la sesión desde una cookie; una app nativa manda `Authorization: Bearer <access
// token>`. `requireUser()` de guards.ts no sirve para esto por dos razones, y ninguna es cosmética:
//
//   1. Llama a `cookies()`, que en un route handler devuelve las cookies de la petición — que en
//      una app nativa no existen.
//   2. **Hace `redirect()` cuando no hay sesión.** Un cliente JSON que recibe un 307 hacia una
//      página HTML de login no tiene forma de distinguirlo de una respuesta válida; lo que necesita
//      es un 401 para saber que debe refrescar el token o pedir credenciales otra vez.
//
// Lo que SÍ se comparte con la web, a propósito: el aprovisionamiento (`provision.ts`), la
// comprobación de suspensión (`suspension.ts`) y toda la lógica de negocio de `service.ts`. La
// única diferencia entre los dos caminos es de dónde sale el token.

/** El actor no pudo resolverse. El handler lo traduce a 401. */
export class UnauthenticatedError extends Error {}

// Cliente sin sesión propia: solo se usa para validar tokens ajenos, así que se construye una vez
// por proceso y no guarda estado de autenticación entre peticiones.
const tokenValidator = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

function extractBearer(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;

  const [scheme, token] = header.split(" ");
  // Comparación insensible a mayúsculas: la RFC 7235 define el esquema como case-insensitive y hay
  // clientes HTTP que mandan "bearer" en minúscula.
  if (scheme?.toLowerCase() !== "bearer") return null;
  return token?.trim() || null;
}

/**
 * Identidad, para endpoints que solo leen.
 *
 * `getUser(token)` revalida contra el servidor de Auth de Supabase en cada llamada, igual que hace
 * la web. No se decodifica el JWT localmente a propósito: un token firmado sigue verificando aunque
 * la sesión se haya revocado con "cerrar sesión en todos los dispositivos", y en una app que
 * custodia cédulas y medios de pago esa diferencia importa.
 */
export async function requireUserFromToken(
  request: Request,
): Promise<ProvisionedUser> {
  const token = extractBearer(request);
  if (!token) {
    throw new UnauthenticatedError("Falta el token de acceso.");
  }

  const {
    data: { user },
    error,
  } = await tokenValidator.auth.getUser(token);

  if (error || !user) {
    throw new UnauthenticatedError("El token no es válido o expiró.");
  }

  const actor = await provisionUser(user);
  if (!actor) {
    // Cuenta eliminada con un token todavía vigente. 401 y no 403: para el cliente el efecto
    // correcto es tirar la sesión, no reintentar.
    throw new UnauthenticatedError("Esta cuenta ya no existe.");
  }

  return actor;
}

/**
 * Identidad **y** capacidad de actuar. El equivalente de `requireActiveUser()` para la API.
 *
 * Mismo reparto que en la web: un suspendido lee, pero no escribe. Puede consultar sus reservas y
 * borrar su cuenta —la guideline 5.1.1(v) no admite excepciones por mala conducta— pero no publica,
 * no reserva y no escribe en el chat.
 */
export async function requireActiveUserFromToken(
  request: Request,
): Promise<ProvisionedUser> {
  const actor = await requireUserFromToken(request);
  assertNotSuspended(actor);
  return actor;
}

/**
 * Actor si hay token válido, `null` si no hay ninguno.
 *
 * Para endpoints públicos que se comportan distinto con sesión: el listado de vehículos esconde las
 * publicaciones de usuarios bloqueados cuando sabe quién mira (guideline 1.2), pero tiene que
 * seguir respondiendo a quien navega sin cuenta.
 *
 * Un token presente pero inválido SÍ falla: dejarlo pasar como anónimo escondería un token expirado
 * detrás de resultados aparentemente correctos, y el cliente nunca sabría que debe refrescarlo.
 */
export async function optionalUserFromToken(
  request: Request,
): Promise<ProvisionedUser | null> {
  if (!extractBearer(request)) return null;
  return requireUserFromToken(request);
}
