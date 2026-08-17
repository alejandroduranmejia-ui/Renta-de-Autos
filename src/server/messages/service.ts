import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLog, bookings, messages, vehicles } from "@/lib/db/schema";
import { findObjectionableTerm } from "@/lib/moderation/filter";
import { ContentRejectedError, NotFoundError } from "@/server/errors";
import { isBlockedBetween } from "@/server/moderation/service";

// Extraído de `mutations.ts` el 2026-08-08, al añadir el cumplimiento de la App Store. Antes toda
// la lógica del chat vivía en el wrapper "use server", lo que la hacía imposible de probar sin el
// request context de Next.js (CLAUDE.md, regla 6) y no dejaba a la API móvil reutilizarla. Ahora
// web e iOS llaman esta misma función.

type Actor = { id: string };

export async function sendMessageCore(
  actor: Actor,
  params: { bookingId: string; body: string },
) {
  // Autoriza solo al renter o al owner de esa reserva — la política RLS de la migración 0003 es
  // defensa en profundidad para un futuro insert directo del cliente, no lo único que protege esto
  // (blueprint.md §9, paso 13).
  const [row] = await db
    .select({ renterId: bookings.renterId, ownerId: vehicles.ownerId })
    .from(bookings)
    .innerJoin(vehicles, eq(vehicles.id, bookings.vehicleId))
    .where(eq(bookings.id, params.bookingId))
    .limit(1);
  if (!row || (row.renterId !== actor.id && row.ownerId !== actor.id)) {
    throw new NotFoundError("Reserva no encontrada.");
  }

  const counterpartId = row.renterId === actor.id ? row.ownerId : row.renterId;

  // Un bloqueo cierra el hilo en los DOS sentidos (guideline 1.2). Se comprueba antes del filtro de
  // contenido porque es más barato y porque un hilo cerrado no necesita opinar sobre el texto.
  //
  // El mensaje no dice quién bloqueó a quién: si lo dijera, cualquiera podría averiguar que lo
  // bloquearon —dato que la víctima no eligió compartir— mandando un mensaje de prueba.
  if (await isBlockedBetween(actor.id, counterpartId)) {
    throw new NotFoundError("Esta conversación ya no está disponible.");
  }

  // Filtro de ingreso — pieza 1 de las cinco de la guideline 1.2.
  const flagged = findObjectionableTerm(params.body);
  if (flagged) {
    // El término queda registrado para que un humano pueda auditar si el filtro rechaza de más;
    // el cuerpo completo NO se guarda, porque sería conservar justo el contenido que se rechazó.
    await db.insert(auditLog).values({
      actorId: actor.id,
      action: "moderation.message_blocked",
      targetType: "booking",
      targetId: params.bookingId,
      metadata: { term: flagged },
    });
    throw new ContentRejectedError(
      "Tu mensaje contiene lenguaje que no permitimos. Edítalo e inténtalo de nuevo.",
    );
  }

  const [created] = await db
    .insert(messages)
    .values({
      bookingId: params.bookingId,
      senderId: actor.id,
      body: params.body,
    })
    .returning();

  return created;
}
