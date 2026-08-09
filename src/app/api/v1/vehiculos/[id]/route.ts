import { z } from "zod";
import { apiRoute, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import { optionalUserFromToken } from "@/server/auth/bearer";
import { NotFoundError } from "@/server/errors";
import {
  getVehicleDetail,
  getVehicleUnavailableDates,
} from "@/server/vehicles/queries";

export { OPTIONS } from "@/server/api/handler";

// Ficha completa: los mismos datos que la página web, más las fechas no disponibles.
//
// Van juntas en una sola respuesta a propósito. La pantalla de detalle en móvil necesita las dos
// para pintar el calendario, y en una red celular dos viajes en serie se notan; la web puede
// permitirse dos consultas porque las hace en el servidor.
export const GET = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await optionalUserFromToken(request);

    const vehiculo = await getVehicleDetail(id, actor?.id);
    // `null` cubre tres casos que el cliente no debe poder distinguir: no existe, no está activo, o
    // hay un bloqueo entre las partes. Decir cuál filtraría que alguien te bloqueó.
    if (!vehiculo) throw new NotFoundError("Vehículo no encontrado.");

    const fechasNoDisponibles = await getVehicleUnavailableDates(vehiculo.id);

    return ok({ vehiculo, fechasNoDisponibles });
  },
);
