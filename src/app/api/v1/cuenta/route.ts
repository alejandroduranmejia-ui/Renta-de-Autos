import {
  deleteAccountCore,
  getDeletionBlocker,
} from "@/server/account/service";
import { apiRoute, ok } from "@/server/api/handler";
import { requireUserFromToken } from "@/server/auth/bearer";

export { OPTIONS } from "@/server/api/handler";

// Borrado de cuenta desde la app — guideline 5.1.1(v) de la App Store.
//
// El revisor abre la app, busca cómo borrar la cuenta y, si no lo encuentra, rechaza sin mirar nada
// más. Este endpoint es lo que hace que el botón de la pantalla de Ajustes funcione de verdad.
//
// `requireUserFromToken` y NO la variante activa: un suspendido tiene que poder borrarse. La
// 5.1.1(v) no admite excepciones por mala conducta, y una suspensión que además atrapa a la persona
// dentro del producto es justo lo que Apple castiga.

/** Consulta previa: ¿hay algo que impida borrar? La app lo llama al abrir la pantalla, para avisar
 *  antes de que el usuario confirme y no después. */
export const GET = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  const impedimento = await getDeletionBlocker(actor.id);

  return ok({
    puedeEliminar: impedimento === null,
    impedimento,
  });
});

export const DELETE = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  const resultado = await deleteAccountCore(actor);

  // La app tiene que borrar su copia de la sesión al recibir esto: el usuario ya no existe en
  // Supabase Auth, así que el refresh token que guarda en `expo-secure-store` ya no sirve.
  return ok({ eliminada: true, ...resultado });
});
