import { z } from "zod";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import { sendMessageCore } from "@/server/messages/service";

export { OPTIONS } from "@/server/api/handler";

const cuerpoSchema = z.object({
  texto: z.string().trim().min(1).max(2000),
});

/**
 * Envía un mensaje en el hilo de una reserva.
 *
 * `sendMessageCore` aplica las tres reglas que importan y ninguna se reimplementa aquí: autoriza a
 * los dos participantes, corta el hilo si hay un bloqueo entre ellos, y pasa el texto por el filtro
 * de contenido (guideline 1.2). Un endpoint que se saltara cualquiera de las tres sería una puerta
 * trasera a la moderación desde la app.
 *
 * No hace falta devolver el mensaje al cliente para pintarlo: la app está suscrita al mismo canal
 * de Supabase Realtime que la web y lo recibe por ahí. Se devuelve igual para que la UI pueda
 * mostrarlo de inmediato sin esperar el ida y vuelta del canal.
 */
export const POST = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);

    // El mismo límite que la web: 30 por minuto deja conversar con holgura y corta el llenado
    // automatizado del hilo.
    await limitarPorActor("mensajes", actor.id, 30, 60);

    const { texto } = cuerpoSchema.parse(await request.json());
    const mensaje = await sendMessageCore(actor, {
      bookingId: id,
      body: texto,
    });

    return ok({ mensaje }, 201);
  },
);
