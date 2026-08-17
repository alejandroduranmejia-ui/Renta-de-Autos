import { z } from "zod";
import { apiRoute, ok } from "@/server/api/handler";
import { idSchema, paramsIdSchema } from "@/server/api/schemas";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import {
  blockVehicleDatesCore,
  unblockVehicleDatesCore,
} from "@/server/vehicles/service";

export { OPTIONS } from "@/server/api/handler";

// Bloqueo y desbloqueo de fechas por el anfitrión: los días que su carro no está disponible.
//
// Ojo con el nombre: esto NO tiene nada que ver con bloquear usuarios (guideline 1.2). Son dos
// "bloqueos" distintos que conviven en el producto —uno de calendario y otro de moderación— y
// confundirlos al leer el código es fácil. El de moderación vive en `/api/v1/moderacion/bloqueos`.

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Usa el formato AAAA-MM-DD.");

const bloquearSchema = z.object({
  desde: fecha,
  hasta: fecha,
  motivo: z.string().trim().max(200).optional(),
});

export const POST = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);
    const { desde, hasta, motivo } = bloquearSchema.parse(await request.json());

    const excepcion = await blockVehicleDatesCore(actor, id, {
      from: desde,
      to: hasta,
      reason: motivo,
    });

    return ok({ excepcion }, 201);
  },
);

const desbloquearSchema = z.object({ excepcionId: idSchema });

export const DELETE = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);
    const { excepcionId } = desbloquearSchema.parse(await request.json());

    await unblockVehicleDatesCore(actor, id, excepcionId);
    return ok({ eliminada: true });
  },
);
