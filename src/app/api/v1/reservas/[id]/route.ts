import { z } from "zod";
import { apiRoute, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import {
  requireActiveUserFromToken,
  requireUserFromToken,
} from "@/server/auth/bearer";
import { cancelBookingCore } from "@/server/bookings/service";
import { getBookingThread } from "@/server/messages/queries";

export { OPTIONS } from "@/server/api/handler";

/**
 * Detalle de la reserva con su hilo de chat.
 *
 * `getBookingThread` ya autoriza —solo arrendatario y anfitrión— y lanza `NotFoundError` para una
 * reserva ajena, que el mapeador traduce a 404 y nunca a 403. Es la misma función que usa la web,
 * así que las dos superficies deciden igual qué se ve, incluidos los mensajes retirados por
 * moderación, que llegan con `body: null` y `hidden: true`.
 */
export const GET = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireUserFromToken(request);

    return ok(await getBookingThread(actor, id));
  },
);

/** Cancelar. Es una escritura, así que un suspendido no puede — pero tampoco lo necesita: sus
 *  reservas activas son justo lo que le impide borrar la cuenta, y eso lo resuelve soporte. */
export const DELETE = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);

    await cancelBookingCore(actor, id);
    return ok({ cancelada: true });
  },
);
