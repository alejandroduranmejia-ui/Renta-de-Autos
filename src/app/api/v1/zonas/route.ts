import { apiRoute, ok } from "@/server/api/handler";
import { listActiveZones } from "@/server/vehicles/queries";

export { OPTIONS } from "@/server/api/handler";

// Zonas con al menos un vehículo activo, para el filtro de búsqueda. Público y sin parámetros: no
// hay nada que autorizar y la respuesta es idéntica para todos.
export const GET = apiRoute(async () => ok({ zonas: await listActiveZones() }));
