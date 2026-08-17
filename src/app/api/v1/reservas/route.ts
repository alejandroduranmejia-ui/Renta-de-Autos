import { z } from "zod";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { idSchema } from "@/server/api/schemas";
import {
  requireActiveUserFromToken,
  requireUserFromToken,
} from "@/server/auth/bearer";
import { listMyBookings } from "@/server/bookings/queries";
import { createBookingCore } from "@/server/bookings/service";

export { OPTIONS } from "@/server/api/handler";

/** Reservas del usuario como arrendatario. Leer se permite estando suspendido. */
export const GET = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  return ok({ reservas: await listMyBookings(actor.id) });
});

const crearSchema = z.object({
  vehiculoId: idSchema,
  desde: z.coerce.date(),
  hasta: z.coerce.date(),
});

/**
 * Crea una reserva en estado `held`.
 *
 * Llama exactamente la misma `createBookingCore` que la web: la defensa real contra el doble
 * booking no está aquí ni en el servicio, sino en el exclusion constraint `excl_bookings_no_overlap`
 * de la base de datos (.claude/rules/database.md). Un endpoint nuevo no puede saltárselo, que es
 * justamente por lo que esa defensa vive donde vive.
 */
export const POST = apiRoute(async (request) => {
  const actor = await requireActiveUserFromToken(request);
  // Cada intento crea un hold que bloquea fechas para los demás. 10 por hora deja reintentar
  // cuando el pago falla, y corta el acaparamiento del calendario de un vehículo.
  await limitarPorActor("reserva", actor.id, 10, 3600);

  const { vehiculoId, desde, hasta } = crearSchema.parse(await request.json());

  const reserva = await createBookingCore(actor, {
    vehicleId: vehiculoId,
    startsAt: desde,
    endsAt: hasta,
  });

  return ok({ reserva }, 201);
});
