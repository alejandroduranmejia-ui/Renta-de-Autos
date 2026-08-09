import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, messages, users, vehicles } from "@/lib/db/schema";
import { NotFoundError } from "@/server/errors";
import { isBlockedBetween } from "@/server/moderation/service";

export type ThreadMessage = {
  id: string;
  senderId: string;
  /** `null` cuando el mensaje fue retirado por moderación — el cuerpo nunca sale de la base. */
  body: string | null;
  hidden: boolean;
  createdAt: Date;
};

export type BookingThread = {
  booking: {
    id: string;
    status: string;
    startsAt: Date;
    endsAt: Date;
    priceCents: number;
    depositHoldCents: number;
    currency: string;
  };
  vehicle: { id: string; make: string; model: string };
  counterpart: { id: string; fullName: string; avatarUrl: string | null };
  messages: ThreadMessage[];
  /** Hay un bloqueo entre las dos partes: el hilo se muestra, pero no admite mensajes nuevos. */
  blocked: boolean;
};

/**
 * El hilo completo de una reserva, ya autorizado.
 *
 * Vive en `src/server/` y no en la página porque la ruta tenía la consulta escrita a mano contra
 * `db/`, que la tabla de límites de CLAUDE.md prohíbe, y porque la app de iPhone necesita
 * exactamente estos mismos datos. Un solo sitio decide qué se ve.
 */
export async function getBookingThread(
  actor: { id: string },
  bookingId: string,
): Promise<BookingThread> {
  const [row] = await db
    .select({
      booking: bookings,
      vehicleId: vehicles.id,
      make: vehicles.make,
      model: vehicles.model,
      ownerId: vehicles.ownerId,
    })
    .from(bookings)
    .innerJoin(vehicles, eq(vehicles.id, bookings.vehicleId))
    .where(eq(bookings.id, bookingId))
    .limit(1);

  // 404 y nunca 403 al cruzar el límite de otro usuario (.claude/rules/auth-authz.md).
  if (!row || (row.booking.renterId !== actor.id && row.ownerId !== actor.id)) {
    throw new NotFoundError("Reserva no encontrada.");
  }

  const counterpartId =
    row.booking.renterId === actor.id ? row.ownerId : row.booking.renterId;

  const [thread, [counterpart], blocked] = await Promise.all([
    db
      .select({
        id: messages.id,
        senderId: messages.senderId,
        body: messages.body,
        hiddenAt: messages.hiddenAt,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.bookingId, bookingId))
      .orderBy(asc(messages.createdAt)),
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.id, counterpartId))
      .limit(1),
    isBlockedBetween(actor.id, counterpartId),
  ]);

  return {
    booking: {
      id: row.booking.id,
      status: row.booking.status,
      startsAt: row.booking.startsAt,
      endsAt: row.booking.endsAt,
      priceCents: row.booking.priceCents,
      depositHoldCents: row.booking.depositHoldCents,
      currency: row.booking.currency,
    },
    vehicle: { id: row.vehicleId, make: row.make, model: row.model },
    counterpart: counterpart ?? {
      id: counterpartId,
      fullName: "Usuario",
      avatarUrl: null,
    },
    // Un mensaje retirado se muestra como lápida en lugar de desaparecer. Borrarlo de la vista
    // dejaría al autor sin saber que se le retiró algo y al otro con un hueco inexplicable en la
    // conversación; la lápida cuenta lo que pasó sin volver a mostrar el contenido.
    messages: thread.map((m) => ({
      id: m.id,
      senderId: m.senderId,
      body: m.hiddenAt ? null : m.body,
      hidden: m.hiddenAt !== null,
      createdAt: m.createdAt,
    })),
    blocked,
  };
}
