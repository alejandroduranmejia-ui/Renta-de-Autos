import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/lib/db";
import {
  contentReports,
  messages,
  userBlocks,
  users,
  vehicles,
} from "@/lib/db/schema";

// Horas que la App Store fija como plazo para actuar sobre contenido reportado (guideline 1.2). No
// es una cifra decorativa: la cola del admin la usa para marcar en rojo lo que ya se pasó, porque un
// SLA que no se ve en pantalla no se cumple.
export const REPORT_SLA_HOURS = 24;

export type OpenReport = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  note: string | null;
  createdAt: Date;
  hoursOpen: number;
  overdue: boolean;
  reporterName: string;
  /** Texto del contenido reportado, para que el admin decida sin abrir otra pestaña. */
  preview: string | null;
  offenderId: string | null;
  offenderName: string | null;
  offenderSuspended: boolean;
  targetAlreadyHidden: boolean;
};

/**
 * Cola de moderación, lo más viejo primero.
 *
 * El orden es lo contrario de lo habitual en un listado (normalmente lo más nuevo arriba) y es
 * intencional: lo que arriesga incumplir el plazo de 24 h es el reporte más antiguo, así que ése es
 * el que tiene que estar delante de los ojos del admin.
 */
export async function listOpenReports(): Promise<OpenReport[]> {
  const rows = await db
    .select({
      id: contentReports.id,
      targetType: contentReports.targetType,
      targetId: contentReports.targetId,
      reason: contentReports.reason,
      note: contentReports.note,
      createdAt: contentReports.createdAt,
      reporterName: users.fullName,
    })
    .from(contentReports)
    .innerJoin(users, eq(users.id, contentReports.reporterId))
    .where(eq(contentReports.status, "open"))
    .orderBy(asc(contentReports.createdAt));

  // Se resuelve el contenido de cada reporte en tres consultas agrupadas por tipo, no una por fila:
  // la cola puede tener decenas de reportes y un N+1 aquí se nota.
  const vehicleIds = rows
    .filter((r) => r.targetType === "vehicle")
    .map((r) => r.targetId);
  const messageIds = rows
    .filter((r) => r.targetType === "message")
    .map((r) => r.targetId);
  const userIds = rows
    .filter((r) => r.targetType === "user")
    .map((r) => r.targetId);

  const [vehicleRows, messageRows, userRows] = await Promise.all([
    vehicleIds.length
      ? db
          .select({
            id: vehicles.id,
            make: vehicles.make,
            model: vehicles.model,
            description: vehicles.description,
            ownerId: vehicles.ownerId,
            hiddenAt: vehicles.hiddenAt,
          })
          .from(vehicles)
          .where(inArray(vehicles.id, vehicleIds))
      : Promise.resolve([]),
    messageIds.length
      ? db
          .select({
            id: messages.id,
            body: messages.body,
            senderId: messages.senderId,
            hiddenAt: messages.hiddenAt,
          })
          .from(messages)
          .where(inArray(messages.id, messageIds))
      : Promise.resolve([]),
    userIds.length
      ? db
          .select({ id: users.id })
          .from(users)
          .where(inArray(users.id, userIds))
      : Promise.resolve([]),
  ]);

  const vehicleById = new Map(vehicleRows.map((v) => [v.id, v]));
  const messageById = new Map(messageRows.map((m) => [m.id, m]));
  const userExists = new Set(userRows.map((u) => u.id));

  // Los nombres y el estado de suspensión de todos los infractores, en una sola consulta más.
  const offenderIds = new Set<string>();
  for (const row of rows) {
    if (row.targetType === "vehicle") {
      const v = vehicleById.get(row.targetId);
      if (v) offenderIds.add(v.ownerId);
    } else if (row.targetType === "message") {
      const m = messageById.get(row.targetId);
      if (m) offenderIds.add(m.senderId);
    } else if (userExists.has(row.targetId)) {
      offenderIds.add(row.targetId);
    }
  }

  const offenderRows = offenderIds.size
    ? await db
        .select({
          id: users.id,
          fullName: users.fullName,
          suspendedAt: users.suspendedAt,
        })
        .from(users)
        .where(inArray(users.id, [...offenderIds]))
    : [];
  const offenderById = new Map(offenderRows.map((u) => [u.id, u]));

  const now = Date.now();

  return rows.map((row) => {
    let preview: string | null = null;
    let offenderId: string | null = null;
    let targetAlreadyHidden = false;

    if (row.targetType === "vehicle") {
      const v = vehicleById.get(row.targetId);
      if (v) {
        preview = [`${v.make} ${v.model}`, v.description]
          .filter(Boolean)
          .join(" — ");
        offenderId = v.ownerId;
        targetAlreadyHidden = v.hiddenAt !== null;
      }
    } else if (row.targetType === "message") {
      const m = messageById.get(row.targetId);
      if (m) {
        preview = m.body;
        offenderId = m.senderId;
        targetAlreadyHidden = m.hiddenAt !== null;
      }
    } else if (userExists.has(row.targetId)) {
      offenderId = row.targetId;
    }

    const offender = offenderId ? offenderById.get(offenderId) : undefined;
    const hoursOpen = (now - row.createdAt.getTime()) / 3_600_000;

    return {
      ...row,
      hoursOpen,
      overdue: hoursOpen > REPORT_SLA_HOURS,
      preview,
      offenderId,
      offenderName: offender?.fullName ?? null,
      offenderSuspended: Boolean(offender?.suspendedAt),
      targetAlreadyHidden,
    };
  });
}

/** Los usuarios que este actor tiene bloqueados, para la pantalla de Ajustes. */
export async function listBlockedUsers(actorId: string) {
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      blockedAt: userBlocks.createdAt,
    })
    .from(userBlocks)
    .innerJoin(users, eq(users.id, userBlocks.blockedId))
    .where(eq(userBlocks.blockerId, actorId))
    .orderBy(desc(userBlocks.createdAt));
}

/** Ids que este actor no debe ver, en cualquiera de los dos sentidos del bloqueo. */
export async function listBlockedUserIds(actorId: string): Promise<string[]> {
  const rows = await db
    .select({
      blockerId: userBlocks.blockerId,
      blockedId: userBlocks.blockedId,
    })
    .from(userBlocks)
    .where(
      or(eq(userBlocks.blockerId, actorId), eq(userBlocks.blockedId, actorId)),
    );

  return rows.map((r) => (r.blockerId === actorId ? r.blockedId : r.blockerId));
}

/** Cuenta de reportes abiertos, para el badge del panel de admin. */
export async function countOpenReports(): Promise<number> {
  const [row] = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(contentReports)
    .where(eq(contentReports.status, "open"));
  return row?.value ?? 0;
}

/** Suspendidos vigentes, para que el admin pueda revertir sin buscar el reporte original. */
export async function listSuspendedUsers() {
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      suspendedAt: users.suspendedAt,
      suspendedReason: users.suspendedReason,
    })
    .from(users)
    .where(and(isNotNull(users.suspendedAt), isNull(users.deletedAt)))
    .orderBy(desc(users.suspendedAt));
}
