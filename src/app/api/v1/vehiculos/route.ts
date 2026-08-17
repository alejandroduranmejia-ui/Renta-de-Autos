import { z } from "zod";
import { apiRoute, ok } from "@/server/api/handler";
import { optionalUserFromToken } from "@/server/auth/bearer";
import { listActiveVehicles } from "@/server/vehicles/queries";

export { OPTIONS } from "@/server/api/handler";

// Listado público de vehículos. Es el único endpoint que la app llama antes de que alguien tenga
// cuenta: la guideline 5.1.1(v) de la App Store prohíbe exigir registro para funciones que no lo
// necesitan, y obligar a crear cuenta solo para mirar carros es exactamente ese caso.
//
// Con token, además, esconde las publicaciones de usuarios bloqueados (guideline 1.2). De ahí
// `optionalUserFromToken`: sin sesión responde igual, con sesión responde personalizado.

const numero = z.coerce.number().int().positive().optional();

const filtrosSchema = z.object({
  desde: z.coerce.date().optional(),
  hasta: z.coerce.date().optional(),
  precioMin: numero,
  precioMax: numero,
  zona: z.string().trim().min(1).optional(),
  tipos: z.string().optional(),
  transmision: z.enum(["automatica", "mecanica"]).optional(),
  combustibles: z.string().optional(),
  asientosMin: numero,
  orden: z.enum(["precio_asc", "precio_desc", "recientes"]).optional(),
  pagina: numero,
  porPagina: z.coerce.number().int().min(1).max(50).optional(),
});

/** `tipos=sedan,suv` → `["sedan","suv"]`. Se ignoran los vacíos que deja una coma de más. */
function lista(valor: string | undefined): string[] | undefined {
  if (!valor) return undefined;
  const partes = valor
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return partes.length ? partes : undefined;
}

export const GET = apiRoute(async (request) => {
  const actor = await optionalUserFromToken(request);
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const f = filtrosSchema.parse(params);

  const pagina = await listActiveVehicles({
    viewerId: actor?.id,
    from: f.desde,
    to: f.hasta,
    minPriceCents: f.precioMin,
    maxPriceCents: f.precioMax,
    zone: f.zona,
    vehicleTypes: lista(f.tipos),
    transmission: f.transmision,
    fuelTypes: lista(f.combustibles),
    minSeats: f.asientosMin,
    sort: f.orden,
    page: f.pagina,
    perPage: f.porPagina,
  });

  return ok(pagina);
});
