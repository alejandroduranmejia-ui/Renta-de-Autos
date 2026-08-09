import { z } from "zod";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { idSchema } from "@/server/api/schemas";
import { requireUserFromToken } from "@/server/auth/bearer";
import { listBlockedUsers } from "@/server/moderation/queries";
import { blockUserCore, unblockUserCore } from "@/server/moderation/service";

export { OPTIONS } from "@/server/api/handler";

// Bloquear — pieza 3 de las cinco de la guideline 1.2.
//
// Apple espera encontrar reportar Y bloquear, por separado. Ofrecer solo "reportar" es un rechazo
// frecuente: deja al usuario esperando la respuesta de un tercero cuando lo que necesita es cortar
// el contacto ahora. Por eso esto surte efecto de inmediato y no pasa por moderación.

const cuerpoSchema = z.object({ usuarioId: idSchema });

/** Los usuarios que este actor tiene bloqueados, para la pantalla de Ajustes. */
export const GET = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  return ok({ bloqueados: await listBlockedUsers(actor.id) });
});

export const POST = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  await limitarPorActor("bloqueo", actor.id, 30, 3600);

  const { usuarioId } = cuerpoSchema.parse(await request.json());
  await blockUserCore(actor, usuarioId);

  return ok({ bloqueado: true }, 201);
});

export const DELETE = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);

  const { usuarioId } = cuerpoSchema.parse(await request.json());
  await unblockUserCore(actor, usuarioId);

  // Idempotente: desbloquear a quien no estaba bloqueado no es un error, es el estado que se
  // buscaba.
  return ok({ bloqueado: false });
});
