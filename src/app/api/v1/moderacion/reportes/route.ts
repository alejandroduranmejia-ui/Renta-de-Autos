import { z } from "zod";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { idSchema } from "@/server/api/schemas";
import { requireUserFromToken } from "@/server/auth/bearer";
import { REPORT_REASONS, reportContentCore } from "@/server/moderation/service";

export { OPTIONS } from "@/server/api/handler";

// Reportar contenido — pieza 2 de las cinco de la guideline 1.2 de la App Store.
//
// El revisor comprueba que exista y que se alcance desde el propio contenido, no enterrado en
// ajustes. Sin este endpoint el botón de la app no haría nada, y eso es rechazo.
//
// `requireUserFromToken` y no la variante activa: reportar es autodefensa. Alguien suspendido puede
// seguir siendo acosado, y quitarle la vía de denuncia sería castigarlo dos veces.

const cuerpoSchema = z.object({
  tipo: z.enum(["vehicle", "message", "user"]),
  id: idSchema,
  motivo: z.enum(REPORT_REASONS),
  nota: z.string().trim().max(1000).optional(),
});

export const POST = apiRoute(async (request) => {
  const actor = await requireUserFromToken(request);
  // Holgado a propósito: corta el llenado automatizado de la cola sin estorbar a quien denuncia
  // varias cosas seguidas —cinco mensajes de un mismo acosador, por ejemplo.
  await limitarPorActor("reporte", actor.id, 20, 3600);

  const { tipo, id, motivo, nota } = cuerpoSchema.parse(await request.json());

  const reporte = await reportContentCore(actor, {
    targetType: tipo,
    targetId: id,
    reason: motivo,
    note: nota,
  });

  // Idempotente: reportar dos veces lo mismo devuelve el reporte que ya existía, no un error. La
  // app puede reintentar sin miedo tras un fallo de red.
  return ok({ reporteId: reporte.id, estado: reporte.status }, 201);
});
