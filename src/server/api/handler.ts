import { NextResponse } from "next/server";
import { checkAndIncrement } from "@/lib/rate-limit";
import { toErrorResponse } from "@/server/api/errors";
import { TooManyRequestsError } from "@/server/errors";

// Envoltorio común de los route handlers de `/api/v1`.
//
// Su razón de ser es que ninguna ruta se olvide del `try/catch`. Sin esto, una excepción no
// capturada en cualquiera de los handlers devuelve la página de error HTML de Next.js con un 500 —
// y un cliente nativo que espera JSON se queda sin poder ni siquiera mostrar qué pasó. Peor: en
// desarrollo esa página incluye el stack trace.
//
// También centraliza CORS. La web no lo necesita (mismo origen), pero la app en desarrollo carga
// desde el bundler de Expo y sí manda preflight.

/**
 * Orígenes autorizados a llamar la API con credenciales.
 *
 * Deliberadamente NO se refleja el `Origin` de la petición ni se usa `*`: la API acepta un bearer
 * token, así que un comodín permitiría a cualquier página web hacer peticiones autenticadas desde
 * el navegador de un usuario. La app nativa no manda `Origin` en absoluto —CORS es una restricción
 * del navegador— así que esta lista solo existe para el navegador y para el Expo de desarrollo.
 */
function corsHeaders(origin: string | null): Record<string, string> {
  const permitidos = [
    "http://localhost:8081", // Metro, el bundler de Expo
    "http://localhost:19006", // Expo web
  ];

  const base: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };

  if (origin && permitidos.includes(origin)) {
    base["Access-Control-Allow-Origin"] = origin;
  }
  return base;
}

type Handler<Ctx> = (
  request: Request,
  context: Ctx,
) => Promise<NextResponse> | NextResponse;

/**
 * Envuelve un handler: captura errores, los traduce a JSON y añade las cabeceras de CORS.
 *
 * Se usa así en cada ruta:
 *
 * ```ts
 * export const POST = apiRoute(async (request) => { ... });
 * ```
 */
export function apiRoute<Ctx = unknown>(handler: Handler<Ctx>) {
  return async (request: Request, context: Ctx): Promise<NextResponse> => {
    const origin = request.headers.get("origin");
    let response: NextResponse;

    try {
      response = await handler(request, context);
    } catch (err) {
      response = toErrorResponse(err);
    }

    for (const [clave, valor] of Object.entries(corsHeaders(origin))) {
      response.headers.set(clave, valor);
    }
    return response;
  };
}

/** Respuesta al preflight. Toda ruta de `/api/v1` que acepte POST/PATCH/DELETE debe exportarla. */
export const OPTIONS = apiRoute(
  async () => new NextResponse(null, { status: 204 }),
);

/**
 * Límite de tasa por actor, con la misma implementación que usa la web
 * (`checkAndIncrement`, respaldada por Postgres — blueprint.md §14).
 *
 * Se aplica por id de usuario y no por IP: aquí ya hay sesión, así que la identidad es más fiable
 * que la IP y no castiga a varios usuarios detrás del mismo NAT móvil, que en redes celulares es
 * la norma y no la excepción.
 */
export async function limitarPorActor(
  clave: string,
  actorId: string,
  maximo: number,
  ventanaSegundos: number,
) {
  const limite = await checkAndIncrement(
    `${clave}:${actorId}`,
    maximo,
    ventanaSegundos,
  );
  if (!limite.allowed) {
    throw new TooManyRequestsError(
      "Estás haciendo demasiadas peticiones. Espera un momento.",
    );
  }
}

/** 200 con cuerpo JSON. Azúcar para que los handlers se lean como lo que hacen. */
export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}
