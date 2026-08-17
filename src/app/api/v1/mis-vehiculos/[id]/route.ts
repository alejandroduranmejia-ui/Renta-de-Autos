import { z } from "zod";
import { FEATURE_KEYS } from "@/lib/vehicle-features";
import { apiRoute, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import {
  activateVehicleCore,
  deactivateVehicleCore,
  updateVehicleCore,
} from "@/server/vehicles/service";

export { OPTIONS } from "@/server/api/handler";

// Edición, activación y baja de una publicación propia. Las tres comprueban la propiedad dentro de
// la capa de servicio y devuelven 404 —nunca 403— si el vehículo es de otro.

const actualizarSchema = z.object({
  marca: z.string().trim().min(1).max(60).optional(),
  modelo: z.string().trim().min(1).max(60).optional(),
  anio: z
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear() + 1)
    .optional(),
  placa: z.string().trim().min(3).max(10).optional(),
  color: z.string().trim().min(1).max(30).optional(),
  asientos: z.number().int().min(1).max(20).optional(),
  precioDiaCentavos: z.number().int().positive().optional(),
  descripcion: z.string().trim().max(2000).optional(),
  zona: z.string().trim().max(80).optional(),
  notasRecogida: z.string().trim().max(500).optional(),
  caracteristicas: z.array(z.enum(FEATURE_KEYS)).optional(),
});

export const PATCH = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);
    const v = actualizarSchema.parse(await request.json());

    // `updateVehicleCore` pasa descripción, notas y zona por el filtro de contenido antes de
    // guardar (guideline 1.2). Editar desde la app no es un atajo para saltárselo.
    const vehiculo = await updateVehicleCore(actor, id, {
      make: v.marca,
      model: v.modelo,
      year: v.anio,
      plate: v.placa,
      color: v.color,
      seats: v.asientos,
      dailyPriceCents: v.precioDiaCentavos,
      description: v.descripcion,
      zone: v.zona,
      pickupNotes: v.notasRecogida,
      features: v.caracteristicas,
    });

    return ok({ vehiculo });
  },
);

const accionSchema = z.object({ accion: z.enum(["activar", "desactivar"]) });

/**
 * Activa o desactiva la publicación.
 *
 * Activar puede fallar por cuatro razones de negocio —identidad sin aprobar, documentos
 * incompletos, pagos sin habilitar o menos de tres fotos— y `activateVehicleCore` las devuelve
 * como un resultado, no como una excepción. Se traducen a un **409 con el motivo legible**: la app
 * necesita decirle al anfitrión exactamente qué le falta, no un "no se pudo".
 */
export const POST = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);
    const { accion } = accionSchema.parse(await request.json());

    if (accion === "desactivar") {
      await deactivateVehicleCore(actor, id);
      return ok({ estado: "inactive" });
    }

    const resultado = await activateVehicleCore(actor, id);
    if (!resultado.ok) {
      return ok(
        { error: "no_se_puede_activar", motivo: resultado.reason },
        409,
      );
    }

    return ok({ estado: "active" });
  },
);
