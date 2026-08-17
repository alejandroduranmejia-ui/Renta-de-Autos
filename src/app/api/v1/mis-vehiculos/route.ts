import { z } from "zod";
import { FEATURE_KEYS } from "@/lib/vehicle-features";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import {
  requireActiveUserFromToken,
  requireUserFromToken,
} from "@/server/auth/bearer";
import { listMyVehicles } from "@/server/vehicles/queries";
import { createVehicleCore } from "@/server/vehicles/service";

export { OPTIONS } from "@/server/api/handler";

/** Panel del anfitrión: sus vehículos y si ya puede cobrar. */
export const GET = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  return ok(await listMyVehicles(actor.id));
});

// Mismos valores que aceptan los `check` de la base y el formulario web. Se declaran aquí en vez de
// aceptar texto libre porque un valor fuera de rango reventaría contra el constraint con un error
// de Postgres en vez de un 400 legible.
const crearSchema = z.object({
  marca: z.string().trim().min(1).max(60),
  modelo: z.string().trim().min(1).max(60),
  anio: z
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear() + 1),
  placa: z.string().trim().min(3).max(10),
  color: z.string().trim().min(1).max(30),
  asientos: z.number().int().min(1).max(20),
  precioDiaCentavos: z.number().int().positive(),
  descripcion: z.string().trim().max(2000).optional(),
  zona: z.string().trim().max(80).optional(),
  notasRecogida: z.string().trim().max(500).optional(),
  tipo: z
    .enum([
      "sedan",
      "suv",
      "hatchback",
      "pickup",
      "van",
      "camioneta",
      "deportivo",
    ])
    .optional(),
  transmision: z.enum(["automatica", "mecanica"]).optional(),
  combustible: z
    .enum(["gasolina", "diesel", "hibrido", "electrico", "gas"])
    .optional(),
  caracteristicas: z.array(z.enum(FEATURE_KEYS)).optional(),
});

/**
 * Publica un vehículo. Queda en `pending_review`, no activo.
 *
 * `createVehicleCore` pasa la descripción, las notas y la zona por el filtro de contenido
 * (guideline 1.2) y aplica las mismas reglas de activación que la web: identidad aprobada,
 * documentos al día, pagos habilitados y al menos tres fotos. Publicar desde la app no es un atajo
 * para saltarse ninguna.
 */
export const POST = apiRoute(async (request) => {
  const actor = await requireActiveUserFromToken(request);
  await limitarPorActor("publicar", actor.id, 10, 3600);

  const v = crearSchema.parse(await request.json());

  const vehiculo = await createVehicleCore(actor, {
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
    vehicleType: v.tipo,
    transmission: v.transmision,
    fuelType: v.combustible,
    features: v.caracteristicas,
  });

  return ok({ vehiculo }, 201);
});
