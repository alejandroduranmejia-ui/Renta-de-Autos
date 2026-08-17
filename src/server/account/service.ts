import { and, count, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  auditLog,
  bookings,
  identityVerifications,
  messages,
  userBlocks,
  users,
  vehicleDocuments,
  vehiclePhotos,
  vehicles,
} from "@/lib/db/schema";
import { findObjectionableTerm } from "@/lib/moderation/filter";
import {
  deleteAuthUser,
  deletePrivateObjects,
  deletePublicPhotos,
} from "@/lib/storage";
import { ConflictError } from "@/server/bookings/service";
import { ContentRejectedError, NotFoundError } from "@/server/errors";

// Borrado de cuenta — guideline 5.1.1(v) de la App Store.
//
// Es obligatorio desde 2022 para cualquier app que permita crear una cuenta, y es de los rechazos
// más mecánicos que hay: el revisor abre la app, busca cómo borrar la cuenta, y si no lo encuentra
// en pocos toques rechaza sin mirar nada más. Mandar al usuario a escribir un correo a soporte NO
// cuenta; tiene que poder hacerlo él, desde dentro.
//
// Lo que Apple sí acepta —y este código usa— es negarse cuando hay una obligación pendiente, con
// una explicación de qué hacer para poder borrar.

/**
 * Cambia el nombre visible del usuario.
 *
 * Existe por Sign in with Apple. Apple manda el nombre **solo en la primera autorización**: si esa
 * vez falla, o si la persona elige no compartirlo, se queda como "Usuario" para siempre. En un
 * marketplace donde alguien va a entregar las llaves de su carro a un desconocido, "Usuario" no es
 * un nombre aceptable — y sin esta función no habría forma de arreglarlo desde dentro del producto.
 *
 * El nombre pasa por el filtro de moderación como cualquier otro texto público: se muestra a la
 * otra parte en la ficha y en el chat, así que es una superficie de contenido de usuario más
 * (guideline 1.2).
 */
export async function updateDisplayNameCore(
  actor: { id: string },
  fullName: string,
) {
  const limpio = fullName.trim();
  if (limpio.length < 2 || limpio.length > 80) {
    throw new ConflictError("El nombre debe tener entre 2 y 80 caracteres.");
  }

  const flagged = findObjectionableTerm(limpio);
  if (flagged) {
    await db.insert(auditLog).values({
      actorId: actor.id,
      action: "moderation.name_blocked",
      targetType: "user",
      targetId: actor.id,
      metadata: { term: flagged },
    });
    throw new ContentRejectedError(
      "Ese nombre contiene lenguaje que no permitimos.",
    );
  }

  const [updated] = await db
    .update(users)
    .set({ fullName: limpio })
    .where(and(eq(users.id, actor.id), isNull(users.deletedAt)))
    .returning();
  if (!updated) throw new NotFoundError("Cuenta no encontrada.");

  return updated;
}

/** Estados en los que una reserva todavía ata a las dos partes: hay dinero o un vehículo de por medio. */
const ACTIVE_BOOKING_STATUSES = ["held", "confirmed", "active"] as const;

export type DeletionBlocker = {
  reason: "active_bookings";
  count: number;
};

/**
 * ¿Puede este usuario borrar su cuenta ahora mismo?
 *
 * Se expone aparte de `deleteAccountCore` porque la pantalla necesita avisar ANTES de que el usuario
 * escriba la confirmación. Descubrir el impedimento después de teclear "ELIMINAR" es una mala
 * experiencia, y el revisor de Apple lo va a ver igual que un usuario.
 */
export async function getDeletionBlocker(
  actorId: string,
): Promise<DeletionBlocker | null> {
  const [row] = await db
    .select({ value: count() })
    .from(bookings)
    .innerJoin(vehicles, eq(vehicles.id, bookings.vehicleId))
    .where(
      and(
        inArray(bookings.status, [...ACTIVE_BOOKING_STATUSES]),
        or(
          eq(bookings.renterId, actorId),
          // También como anfitrión: si alguien tiene su carro rentado ahora mismo, borrar su cuenta
          // dejaría al arrendatario sin con quién coordinar la devolución.
          eq(vehicles.ownerId, actorId),
        ),
      ),
    );

  const active = row?.value ?? 0;
  return active > 0 ? { reason: "active_bookings", count: active } : null;
}

/**
 * Borra la cuenta. Irreversible.
 *
 * Qué desaparece y qué sobrevive, y por qué:
 *
 *  - **Desaparecen** los documentos de identidad y del vehículo (bucket privado), las fotos de los
 *    vehículos (bucket público) y las filas que los apuntaban. Son los datos personales que el
 *    usuario pidió borrar, y conservar una fila apuntando a un archivo ya eliminado no tiene valor
 *    de auditoría, solo es basura.
 *  - **Sobreviven** `bookings`, `charges` y `transfers`, y la propia fila de `users` ya
 *    seudonimizada que esas tres referencian. Son el registro fiscal de operaciones que ocurrieron
 *    de verdad y que Stripe también conserva por su lado. Apple acepta esta retención siempre que
 *    esté escrita en la política de privacidad — por eso `/legal/privacidad` la nombra
 *    explícitamente; si no coincidiera con lo que hace este código, sería una contradicción que el
 *    revisor detecta.
 *  - **Se vacían** los cuerpos de `messages`: son conversación privada con otra persona, no un
 *    registro contable.
 */
export async function deleteAccountCore(actor: { id: string }) {
  const blocker = await getDeletionBlocker(actor.id);
  if (blocker) {
    throw new ConflictError(
      `Tienes ${blocker.count} ${blocker.count === 1 ? "reserva activa" : "reservas activas"}. ` +
        "Cancélalas o espera a que terminen para poder eliminar tu cuenta.",
    );
  }

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.id, actor.id))
    .limit(1);
  if (!existing || existing.deletedAt) {
    throw new NotFoundError("Cuenta no encontrada.");
  }

  const ownedVehicles = await db
    .select({ id: vehicles.id })
    .from(vehicles)
    .where(eq(vehicles.ownerId, actor.id));
  const vehicleIds = ownedVehicles.map((v) => v.id);

  // Se leen las rutas ANTES de tocar la base: una vez borradas las filas ya no se sabría qué
  // archivos quedaron huérfanos en los buckets.
  const [identityDocs, vehicleDocs, photos] = await Promise.all([
    db
      .select({ filePath: identityVerifications.filePath })
      .from(identityVerifications)
      .where(eq(identityVerifications.userId, actor.id)),
    vehicleIds.length
      ? db
          .select({ filePath: vehicleDocuments.filePath })
          .from(vehicleDocuments)
          .where(inArray(vehicleDocuments.vehicleId, vehicleIds))
      : Promise.resolve([]),
    vehicleIds.length
      ? db
          .select({ storagePath: vehiclePhotos.storagePath })
          .from(vehiclePhotos)
          .where(inArray(vehiclePhotos.vehicleId, vehicleIds))
      : Promise.resolve([]),
  ]);

  // El almacenamiento va primero y fuera de la transacción: es otro sistema, no participa del
  // rollback de Postgres. Si falla, la transacción no llega a correr y la cuenta sigue intacta —
  // que es el orden correcto. Al revés (filas borradas, archivos vivos) dejaría documentos de
  // identidad huérfanos y sin nada que los apuntara para poder limpiarlos después.
  await Promise.all([
    deletePrivateObjects([
      ...identityDocs.map((d) => d.filePath),
      ...vehicleDocs.map((d) => d.filePath),
    ]),
    deletePublicPhotos(photos.map((p) => p.storagePath)),
  ]);

  await db.transaction(async (tx) => {
    if (vehicleIds.length) {
      await tx
        .delete(vehiclePhotos)
        .where(inArray(vehiclePhotos.vehicleId, vehicleIds));
      await tx
        .delete(vehicleDocuments)
        .where(inArray(vehicleDocuments.vehicleId, vehicleIds));

      // Baja lógica, no borrado: `bookings` referencia los vehículos y esas reservas se conservan.
      await tx
        .update(vehicles)
        .set({ status: "inactive", deletedAt: new Date() })
        .where(inArray(vehicles.id, vehicleIds));
    }

    await tx
      .delete(identityVerifications)
      .where(eq(identityVerifications.userId, actor.id));

    // Los bloqueos en ambos sentidos: ya no hay a quién esconder ni de quién esconderse.
    await tx.delete(userBlocks).where(eq(userBlocks.blockerId, actor.id));
    await tx.delete(userBlocks).where(eq(userBlocks.blockedId, actor.id));

    await tx
      .update(messages)
      .set({ body: "[mensaje eliminado con la cuenta]" })
      .where(eq(messages.senderId, actor.id));

    // Seudonimización. El correo lleva el id porque `uq_users_email` es único: dos cuentas borradas
    // con el mismo correo placeholder chocarían y la segunda no se podría borrar.
    await tx
      .update(users)
      .set({
        email: `eliminado+${actor.id}@cuenta-eliminada.invalid`,
        fullName: "Usuario eliminado",
        phone: null,
        avatarUrl: null,
        deletedAt: new Date(),
      })
      .where(eq(users.id, actor.id));

    // `actorId` queda en null: la fila de auditoría sobrevive a la cuenta y apuntar a un usuario
    // seudonimizado no aporta nada. Lo que importa registrar es que el borrado ocurrió y cuándo.
    await tx.insert(auditLog).values({
      actorId: null,
      action: "account.deleted",
      targetType: "user",
      targetId: actor.id,
      metadata: { vehiclesDeactivated: vehicleIds.length },
    });
  });

  // Último: mientras exista en `auth.users` puede volver a entrar, y su siguiente `requireUser()`
  // recrearía la fila con los datos de Supabase.
  await deleteAuthUser(actor.id);

  return { deletedVehicles: vehicleIds.length };
}
