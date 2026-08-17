import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  auditLog,
  bookings,
  identityVerifications,
  messages,
  userBlocks,
  users,
  vehiclePhotos,
  vehicles,
} from "@/lib/db/schema";
import {
  deleteAccountCore,
  getDeletionBlocker,
} from "@/server/account/service";
import { ConflictError } from "@/server/bookings/service";
import { submitVerificationCore } from "@/server/identity/service";

// Guideline 5.1.1(v) de la App Store: cualquier app que deje crear una cuenta tiene que dejar
// borrarla desde dentro. Es un rechazo mecánico — el revisor la busca y, si no la encuentra, no
// mira nada más.
//
// Lo que estos tests protegen no es que la función corra, sino el contrato exacto de qué
// desaparece y qué sobrevive. Si alguien "arregla" esto borrando también `bookings`, se lleva por
// delante el registro fiscal; si deja de borrar la cédula del bucket privado, incumple la promesa
// escrita en /legal/privacidad. Las dos cosas son invisibles hasta que ya es tarde.

const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const SOLO = "eeeeeeee-0000-0000-0000-000000000001";
const OTRO = "eeeeeeee-0000-0000-0000-000000000002";
const CON_RESERVA = "eeeeeeee-0000-0000-0000-000000000003";
const VEHICULO = "eeeeeeee-1111-0000-0000-000000000001";
const VEHICULO_OCUPADO = "eeeeeeee-1111-0000-0000-000000000002";
const RESERVA = "eeeeeeee-2222-0000-0000-000000000001";

describe("borrado de cuenta (App Store guideline 5.1.1(v))", () => {
  beforeAll(async () => {
    await db.insert(users).values([
      { id: SOLO, email: `${SOLO}@test.local`, fullName: "Se Va" },
      { id: OTRO, email: `${OTRO}@test.local`, fullName: "Se Queda" },
      {
        id: CON_RESERVA,
        email: `${CON_RESERVA}@test.local`,
        fullName: "Tiene Reserva",
      },
    ]);

    await db.insert(vehicles).values([
      {
        id: VEHICULO,
        ownerId: SOLO,
        make: "Borrado",
        model: "Fixture",
        year: 2024,
        plate: "DEL-001",
        color: "azul",
        seats: 4,
        dailyPriceCents: 100_000,
        currency: "COP",
        status: "active",
      },
      {
        id: VEHICULO_OCUPADO,
        ownerId: CON_RESERVA,
        make: "Ocupado",
        model: "Fixture",
        year: 2024,
        plate: "DEL-002",
        color: "rojo",
        seats: 4,
        dailyPriceCents: 100_000,
        currency: "COP",
        status: "active",
      },
    ]);

    await db.insert(bookings).values({
      id: RESERVA,
      vehicleId: VEHICULO_OCUPADO,
      renterId: OTRO,
      startsAt: new Date("2030-06-01T10:00:00Z"),
      endsAt: new Date("2030-06-03T10:00:00Z"),
      status: "confirmed",
      priceCents: 200_000,
      commissionCents: 20_000,
      depositHoldCents: 50_000,
      currency: "COP",
      timezoneAtBooking: "America/Bogota",
    });
  });

  afterAll(async () => {
    const ids = [SOLO, OTRO, CON_RESERVA];
    await db
      .delete(auditLog)
      .where(inArray(auditLog.targetId, [...ids, VEHICULO]));
    await db.delete(messages).where(eq(messages.bookingId, RESERVA));
    await db.delete(bookings).where(eq(bookings.id, RESERVA));
    await db.delete(userBlocks).where(inArray(userBlocks.blockerId, ids));
    await db
      .delete(identityVerifications)
      .where(inArray(identityVerifications.userId, ids));
    await db
      .delete(vehiclePhotos)
      .where(inArray(vehiclePhotos.vehicleId, [VEHICULO, VEHICULO_OCUPADO]));
    await db
      .delete(vehicles)
      .where(inArray(vehicles.id, [VEHICULO, VEHICULO_OCUPADO]));
    await db.delete(users).where(inArray(users.id, ids));
  });

  describe("cuando hay obligaciones pendientes", () => {
    it("detecta la reserva activa del anfitrión antes de que el usuario confirme", async () => {
      // El aviso llega ANTES de teclear la confirmación: descubrirlo después es una mala pantalla,
      // y el revisor de Apple la ve igual que un usuario.
      const blocker = await getDeletionBlocker(CON_RESERVA);
      expect(blocker).toEqual({ reason: "active_bookings", count: 1 });
    });

    it("cuenta también al arrendatario, no solo al dueño", async () => {
      const blocker = await getDeletionBlocker(OTRO);
      expect(blocker?.count).toBe(1);
    });

    it("se niega a borrar, explicando qué hacer", async () => {
      await expect(
        deleteAccountCore({ id: CON_RESERVA }),
      ).rejects.toBeInstanceOf(ConflictError);

      // Y no dejó nada a medias.
      const [intacto] = await db
        .select()
        .from(users)
        .where(eq(users.id, CON_RESERVA));
      expect(intacto.deletedAt).toBeNull();
      expect(intacto.email).toBe(`${CON_RESERVA}@test.local`);
    });
  });

  describe("cuando no hay nada pendiente", () => {
    it("no encuentra impedimentos", async () => {
      expect(await getDeletionBlocker(SOLO)).toBeNull();
    });

    it("borra la cuenta y todo lo personal, conservando lo fiscal", async () => {
      // Un documento de identidad real en el bucket privado: es el dato más sensible que el borrado
      // tiene que arrastrar, y probarlo con la fila vacía no probaría nada.
      await submitVerificationCore(
        { id: SOLO },
        {
          documentType: "cedula",
          file: JPEG,
          fileName: "cedula.jpg",
          contentType: "image/jpeg",
        },
      );
      await db.insert(userBlocks).values({ blockerId: SOLO, blockedId: OTRO });

      const resultado = await deleteAccountCore({ id: SOLO });
      expect(resultado.deletedVehicles).toBe(1);

      const [borrado] = await db.select().from(users).where(eq(users.id, SOLO));

      // La fila SOBREVIVE, seudonimizada: `bookings`, `charges` y `transfers` la referencian.
      expect(borrado).toBeDefined();
      expect(borrado.deletedAt).not.toBeNull();
      expect(borrado.fullName).toBe("Usuario eliminado");
      expect(borrado.phone).toBeNull();
      expect(borrado.avatarUrl).toBeNull();
      // El correo lleva el id porque `uq_users_email` es único y dos cuentas borradas chocarían.
      expect(borrado.email).toContain(SOLO);
      expect(borrado.email).not.toBe(`${SOLO}@test.local`);

      const docs = await db
        .select()
        .from(identityVerifications)
        .where(eq(identityVerifications.userId, SOLO));
      expect(docs).toHaveLength(0);

      const [vehiculo] = await db
        .select()
        .from(vehicles)
        .where(eq(vehicles.id, VEHICULO));
      expect(vehiculo.deletedAt).not.toBeNull();
      expect(vehiculo.status).toBe("inactive");

      const bloqueos = await db
        .select()
        .from(userBlocks)
        .where(eq(userBlocks.blockerId, SOLO));
      expect(bloqueos).toHaveLength(0);
    });

    it("deja constancia en audit_log sin apuntar al usuario ya seudonimizado", async () => {
      const [registro] = await db
        .select()
        .from(auditLog)
        .where(eq(auditLog.targetId, SOLO));

      expect(registro.action).toBe("account.deleted");
      expect(registro.actorId).toBeNull();
    });

    it("no se puede borrar dos veces", async () => {
      await expect(deleteAccountCore({ id: SOLO })).rejects.toThrow();
    });
  });
});
