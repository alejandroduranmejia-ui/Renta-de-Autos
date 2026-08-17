import { z } from "zod";
import { updateDisplayNameCore } from "@/server/account/service";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { requireUserFromToken } from "@/server/auth/bearer";
import { isApplePrivateRelay } from "@/server/auth/display-name";

export { OPTIONS } from "@/server/api/handler";

// El perfil del propio usuario. Nunca devuelve datos de otro: el id sale del token, no de la URL,
// así que no hay forma de pedir el perfil ajeno por este endpoint.
export const GET = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);

  return ok({
    id: actor.id,
    nombre: actor.fullName,
    correo: actor.email,
    avatarUrl: actor.avatarUrl,
    // La app necesita saberlo para explicar por qué el correo se ve raro, en vez de dejar al
    // usuario pensando que se lo inventamos (Sign in with Apple con correo oculto).
    correoEsAliasApple: isApplePrivateRelay(actor.email),
    esAdmin: actor.isAdmin,
    suspendido: Boolean(actor.suspendedAt),
    motivoSuspension: actor.suspendedReason,
  });
});

const actualizarSchema = z.object({
  nombre: z.string().trim().min(2).max(80),
});

/**
 * Cambia el nombre visible.
 *
 * Usa `requireUserFromToken` y no la variante activa: un suspendido puede corregir sus datos sin
 * publicar nada nuevo, y bloquearlo aquí solo añade fricción. El filtro de moderación se aplica
 * igual dentro del servicio — el nombre es texto público.
 */
export const PATCH = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  await limitarPorActor("perfil", actor.id, 10, 3600);

  const { nombre } = actualizarSchema.parse(await request.json());
  const actualizado = await updateDisplayNameCore(actor, nombre);

  return ok({ id: actualizado.id, nombre: actualizado.fullName });
});
