import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  auditLog,
  bookings,
  contentReports,
  messages,
  userBlocks,
  users,
  vehicles,
} from "@/lib/db/schema";
import { ForbiddenError, NotFoundError } from "@/server/errors";

// Capa de servicio de moderación — funciones puras sin awareness de HTTP, con el actor ya resuelto
// (CLAUDE.md, regla 6). Los wrappers "use server" viven en `mutations.ts` y los handlers de la API
// móvil llaman estas mismas funciones, así que web e iOS moderan exactamente igual.
//
// Esto implementa las piezas 2, 3 y 4 de la guideline 1.2 de la App Store (reportar, bloquear,
// actuar en 24 h). La pieza 1 es el filtro de ingreso (`src/lib/moderation/filter.ts`) y la 5 es el
// contacto de soporte publicado en la app.

export type ReportTargetType = "vehicle" | "message" | "user";

export const REPORT_REASONS = [
  "spam",
  "fraude",
  "contenido_sexual",
  "acoso",
  "violencia",
  "datos_personales",
  "otro",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

type Actor = { id: string };
type AdminActor = { id: string; isAdmin: boolean };

/**
 * Resuelve a quién pertenece el contenido reportado y comprueba que el actor tiene derecho a verlo.
 *
 * Esa segunda parte es la que importa para la seguridad: sin ella, "reportar" se convierte en un
 * oráculo de existencia. Cualquiera podría probar ids de mensajes al azar y distinguir "no existe"
 * de "existe pero no es tuyo" por la respuesta. Por eso un mensaje ajeno devuelve NotFound igual que
 * uno inexistente — la misma regla de 404-y-nunca-403 del resto del repo.
 */
async function resolveReportTarget(
  actor: Actor,
  targetType: ReportTargetType,
  targetId: string,
): Promise<{ offenderId: string }> {
  if (targetType === "vehicle") {
    const [row] = await db
      .select({ ownerId: vehicles.ownerId })
      .from(vehicles)
      .where(and(eq(vehicles.id, targetId), isNull(vehicles.deletedAt)))
      .limit(1);
    if (!row) throw new NotFoundError("Publicación no encontrada.");
    return { offenderId: row.ownerId };
  }

  if (targetType === "message") {
    const [row] = await db
      .select({
        senderId: messages.senderId,
        renterId: bookings.renterId,
        ownerId: vehicles.ownerId,
      })
      .from(messages)
      .innerJoin(bookings, eq(bookings.id, messages.bookingId))
      .innerJoin(vehicles, eq(vehicles.id, bookings.vehicleId))
      .where(eq(messages.id, targetId))
      .limit(1);
    if (!row) throw new NotFoundError("Mensaje no encontrado.");
    // Solo los dos participantes de la reserva ven ese hilo.
    if (row.renterId !== actor.id && row.ownerId !== actor.id) {
      throw new NotFoundError("Mensaje no encontrado.");
    }
    return { offenderId: row.senderId };
  }

  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, targetId), isNull(users.deletedAt)))
    .limit(1);
  if (!row) throw new NotFoundError("Usuario no encontrado.");
  return { offenderId: row.id };
}

export async function reportContentCore(
  actor: Actor,
  params: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    note?: string;
  },
) {
  const { offenderId } = await resolveReportTarget(
    actor,
    params.targetType,
    params.targetId,
  );

  if (offenderId === actor.id) {
    throw new ForbiddenError("No puedes reportar tu propio contenido.");
  }

  return db.transaction(async (tx) => {
    // Idempotente por diseño. `uq_content_reports_open_per_reporter` ya impide dos reportes
    // abiertos del mismo usuario sobre lo mismo, pero chocar contra el índice abortaría la
    // transacción y le mostraría un error a alguien que no hizo nada malo: tocar "Reportar" dos
    // veces, o volver atrás y repetir, es comportamiento normal. Se devuelve el reporte que ya
    // existe y listo.
    const [existing] = await tx
      .select()
      .from(contentReports)
      .where(
        and(
          eq(contentReports.reporterId, actor.id),
          eq(contentReports.targetType, params.targetType),
          eq(contentReports.targetId, params.targetId),
          eq(contentReports.status, "open"),
        ),
      )
      .limit(1);
    if (existing) return existing;

    const [created] = await tx
      .insert(contentReports)
      .values({
        reporterId: actor.id,
        targetType: params.targetType,
        targetId: params.targetId,
        reason: params.reason,
        note: params.note ?? null,
      })
      .returning();

    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "moderation.reported",
      targetType: params.targetType,
      targetId: params.targetId,
      metadata: { reportId: created.id, reason: params.reason, offenderId },
    });

    return created;
  });
}

/**
 * Bloqueo entre usuarios. A diferencia del reporte, no espera a que un admin actúe: surte efecto
 * en cuanto vuelve esta función. Eso es deliberado — la guideline 1.2 pide que el usuario pueda
 * protegerse solo, sin depender de nuestro tiempo de respuesta.
 */
export async function blockUserCore(actor: Actor, blockedId: string) {
  if (blockedId === actor.id) {
    throw new ForbiddenError("No puedes bloquearte a ti mismo.");
  }

  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, blockedId), isNull(users.deletedAt)))
    .limit(1);
  if (!target) throw new NotFoundError("Usuario no encontrado.");

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(userBlocks)
      .where(
        and(
          eq(userBlocks.blockerId, actor.id),
          eq(userBlocks.blockedId, blockedId),
        ),
      )
      .limit(1);
    if (existing) return existing;

    const [created] = await tx
      .insert(userBlocks)
      .values({ blockerId: actor.id, blockedId })
      .returning();

    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "moderation.blocked",
      targetType: "user",
      targetId: blockedId,
    });

    return created;
  });
}

export async function unblockUserCore(actor: Actor, blockedId: string) {
  const deleted = await db
    .delete(userBlocks)
    .where(
      and(
        eq(userBlocks.blockerId, actor.id),
        eq(userBlocks.blockedId, blockedId),
      ),
    )
    .returning();

  if (deleted.length > 0) {
    await db.insert(auditLog).values({
      actorId: actor.id,
      action: "moderation.unblocked",
      targetType: "user",
      targetId: blockedId,
    });
  }

  return deleted[0] ?? null;
}

/**
 * ¿Hay un bloqueo entre estos dos, en cualquier dirección?
 *
 * Los dos sentidos cuentan. Si solo mirara `blocker = actor`, alguien podría seguir escribiéndole a
 * quien lo bloqueó — que es exactamente lo que la víctima quiso evitar.
 */
export async function isBlockedBetween(userA: string, userB: string) {
  const [row] = await db
    .select({ id: userBlocks.id })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, userA), eq(userBlocks.blockedId, userB)),
        and(eq(userBlocks.blockerId, userB), eq(userBlocks.blockedId, userA)),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * Resolución de un reporte por un admin — la pieza 4 de la guideline 1.2 ("actuar en 24 horas").
 *
 * Las tres acciones van en una sola transacción a propósito. Apple pide retirar el contenido **y**
 * expulsar a quien lo publicó; si fueran tres llamadas separadas, un fallo a medio camino dejaría
 * el reporte marcado como resuelto con el contenido todavía visible, que es justo el estado que la
 * guideline castiga.
 */
export async function resolveReportCore(
  actor: AdminActor,
  params: {
    reportId: string;
    decision: "actioned" | "dismissed";
    hideTarget?: boolean;
    suspendOffender?: boolean;
    resolutionNote?: string;
  },
) {
  // Segunda capa: el wrapper ya llamó a requireAdmin(), pero la capa de servicio nunca confía en
  // que ésa fue la única verificación (CLAUDE.md, regla 7).
  if (!actor.isAdmin) {
    throw new ForbiddenError("Solo un admin puede resolver reportes.");
  }

  return db.transaction(async (tx) => {
    const [report] = await tx
      .select()
      .from(contentReports)
      .where(
        and(
          eq(contentReports.id, params.reportId),
          eq(contentReports.status, "open"),
        ),
      )
      .limit(1);
    if (!report) throw new NotFoundError("Reporte no encontrado.");

    const reason = params.resolutionNote ?? "Retirado por moderación.";

    if (params.hideTarget) {
      if (report.targetType === "vehicle") {
        await tx
          .update(vehicles)
          .set({ hiddenAt: new Date(), hiddenReason: reason })
          .where(eq(vehicles.id, report.targetId));
      } else if (report.targetType === "message") {
        await tx
          .update(messages)
          .set({ hiddenAt: new Date(), hiddenReason: reason })
          .where(eq(messages.id, report.targetId));
      }
      // targetType "user" no tiene contenido que ocultar: para un perfil, la acción es suspender.

      await tx.insert(auditLog).values({
        actorId: actor.id,
        action: "moderation.content_hidden",
        targetType: report.targetType,
        targetId: report.targetId,
        metadata: { reportId: report.id },
      });
    }

    if (params.suspendOffender) {
      const offenderId = await resolveOffenderId(tx, report);
      if (offenderId) {
        await tx
          .update(users)
          .set({ suspendedAt: new Date(), suspendedReason: reason })
          .where(eq(users.id, offenderId));

        await tx.insert(auditLog).values({
          actorId: actor.id,
          action: "moderation.user_suspended",
          targetType: "user",
          targetId: offenderId,
          metadata: { reportId: report.id },
        });
      }
    }

    const [updated] = await tx
      .update(contentReports)
      .set({
        status: params.decision,
        resolvedBy: actor.id,
        resolvedAt: new Date(),
        resolutionNote: params.resolutionNote ?? null,
      })
      .where(eq(contentReports.id, report.id))
      .returning();

    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: `moderation.${params.decision}`,
      targetType: "content_report",
      targetId: report.id,
    });

    return updated;
  });
}

// Se vuelve a resolver dentro de la transacción en vez de guardar `offenderId` en la fila del
// reporte: entre que alguien reporta y un admin actúa pueden pasar horas, y un vehículo puede haber
// cambiado de dueño. Suspender al dueño equivocado por un dato viejo es un daño difícil de deshacer.
async function resolveOffenderId(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  report: { targetType: string; targetId: string },
): Promise<string | null> {
  if (report.targetType === "user") return report.targetId;

  if (report.targetType === "vehicle") {
    const [row] = await tx
      .select({ ownerId: vehicles.ownerId })
      .from(vehicles)
      .where(eq(vehicles.id, report.targetId))
      .limit(1);
    return row?.ownerId ?? null;
  }

  const [row] = await tx
    .select({ senderId: messages.senderId })
    .from(messages)
    .where(eq(messages.id, report.targetId))
    .limit(1);
  return row?.senderId ?? null;
}

/** Revierte una suspensión — el reporte resultó infundado o el usuario apeló con razón. */
export async function reinstateUserCore(actor: AdminActor, userId: string) {
  if (!actor.isAdmin) {
    throw new ForbiddenError("Solo un admin puede reactivar cuentas.");
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(users)
      .set({ suspendedAt: null, suspendedReason: null })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) throw new NotFoundError("Usuario no encontrado.");

    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "moderation.user_reinstated",
      targetType: "user",
      targetId: userId,
    });

    return updated;
  });
}
