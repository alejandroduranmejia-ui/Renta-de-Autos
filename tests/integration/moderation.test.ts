import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
import { assertNotSuspended } from "@/server/auth/suspension";
import {
  AccountSuspendedError,
  ContentRejectedError,
  ForbiddenError,
  NotFoundError,
} from "@/server/errors";
import { sendMessageCore } from "@/server/messages/service";
import {
  blockUserCore,
  isBlockedBetween,
  reinstateUserCore,
  reportContentCore,
  resolveReportCore,
  unblockUserCore,
} from "@/server/moderation/service";
import { listActiveVehicles } from "@/server/vehicles/queries";

// Las cinco piezas que la guideline 1.2 de la App Store exige para contenido generado por usuarios.
// Lo que se prueba aquí no es que las funciones "no revienten", sino que **surten efecto**: un
// bloqueo que no esconde nada y una suspensión que no impide escribir son exactamente el motivo por
// el que Apple baja una app ya publicada.
//
// Se prueba la capa de servicio directamente, con actores ya resueltos — los wrappers de
// mutations.ts necesitan el request context de Next.js, que Vitest no tiene (CLAUDE.md, regla 6).

const OWNER = "dddddddd-0000-0000-0000-000000000001";
const RENTER = "dddddddd-0000-0000-0000-000000000002";
const ADMIN = "dddddddd-0000-0000-0000-000000000003";
const VEHICLE = "dddddddd-1111-0000-0000-000000000001";
const BOOKING = "dddddddd-2222-0000-0000-000000000001";

describe("moderación (App Store guideline 1.2)", () => {
  beforeAll(async () => {
    await db.insert(users).values([
      { id: OWNER, email: `${OWNER}@test.local`, fullName: "Dueño Prueba" },
      {
        id: RENTER,
        email: `${RENTER}@test.local`,
        fullName: "Arrendatario Prueba",
      },
      {
        id: ADMIN,
        email: `${ADMIN}@test.local`,
        fullName: "Admin Prueba",
        isAdmin: true,
      },
    ]);

    await db.insert(vehicles).values({
      id: VEHICLE,
      ownerId: OWNER,
      make: "Moderación",
      model: "Fixture",
      year: 2024,
      plate: "MOD-001",
      color: "negro",
      seats: 4,
      dailyPriceCents: 100_000,
      currency: "COP",
      status: "active",
    });

    await db.insert(bookings).values({
      id: BOOKING,
      vehicleId: VEHICLE,
      renterId: RENTER,
      startsAt: new Date("2030-01-01T10:00:00Z"),
      endsAt: new Date("2030-01-03T10:00:00Z"),
      status: "confirmed",
      priceCents: 200_000,
      commissionCents: 20_000,
      depositHoldCents: 50_000,
      currency: "COP",
      timezoneAtBooking: "America/Bogota",
    });
  });

  afterAll(async () => {
    const ids = [OWNER, RENTER, ADMIN];
    await db.delete(auditLog).where(inArray(auditLog.actorId, ids));
    await db
      .delete(contentReports)
      .where(inArray(contentReports.reporterId, ids));
    await db.delete(userBlocks).where(inArray(userBlocks.blockerId, ids));
    await db.delete(messages).where(eq(messages.bookingId, BOOKING));
    await db.delete(bookings).where(eq(bookings.id, BOOKING));
    await db.delete(vehicles).where(eq(vehicles.id, VEHICLE));
    await db.delete(users).where(inArray(users.id, ids));
  });

  describe("filtro de ingreso", () => {
    it("rechaza un mensaje con lenguaje objetable y no lo guarda", async () => {
      await expect(
        sendMessageCore(
          { id: RENTER },
          { bookingId: BOOKING, body: "eres un pendejo" },
        ),
      ).rejects.toBeInstanceOf(ContentRejectedError);

      const guardados = await db
        .select()
        .from(messages)
        .where(eq(messages.bookingId, BOOKING));
      expect(guardados).toHaveLength(0);
    });

    it("deja pasar un mensaje normal", async () => {
      const creado = await sendMessageCore(
        { id: RENTER },
        { bookingId: BOOKING, body: "Hola, ¿a qué hora entregas el carro?" },
      );
      expect(creado.body).toContain("a qué hora");
    });
  });

  describe("reportar", () => {
    it("no deja reportar tu propio contenido", async () => {
      await expect(
        reportContentCore(
          { id: OWNER },
          { targetType: "vehicle", targetId: VEHICLE, reason: "spam" },
        ),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("devuelve 404 y no un 403 al reportar contenido de un hilo ajeno", async () => {
      // Si distinguiera "no existe" de "no es tuyo", reportar sería un oráculo para averiguar qué
      // ids de mensaje existen.
      const [ajeno] = await db
        .select()
        .from(messages)
        .where(eq(messages.bookingId, BOOKING))
        .limit(1);

      await expect(
        reportContentCore(
          { id: ADMIN },
          { targetType: "message", targetId: ajeno.id, reason: "acoso" },
        ),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("es idempotente: reportar dos veces no llena la cola", async () => {
      const primero = await reportContentCore(
        { id: RENTER },
        { targetType: "vehicle", targetId: VEHICLE, reason: "fraude" },
      );
      const segundo = await reportContentCore(
        { id: RENTER },
        { targetType: "vehicle", targetId: VEHICLE, reason: "fraude" },
      );

      expect(segundo.id).toBe(primero.id);

      const abiertos = await db
        .select()
        .from(contentReports)
        .where(eq(contentReports.reporterId, RENTER));
      expect(abiertos).toHaveLength(1);
    });
  });

  describe("bloquear", () => {
    afterAll(async () => {
      await unblockUserCore({ id: RENTER }, OWNER);
    });

    it("no deja bloquearte a ti mismo", async () => {
      await expect(
        blockUserCore({ id: RENTER }, RENTER),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("cuenta en los dos sentidos", async () => {
      await blockUserCore({ id: RENTER }, OWNER);

      expect(await isBlockedBetween(RENTER, OWNER)).toBe(true);
      // El sentido inverso también: si no, el bloqueado podría seguir escribiéndole a quien lo
      // bloqueó, que es justo lo que la víctima quiso evitar.
      expect(await isBlockedBetween(OWNER, RENTER)).toBe(true);
    });

    it("cierra el chat de verdad, en ambas direcciones", async () => {
      await expect(
        sendMessageCore(
          { id: RENTER },
          { bookingId: BOOKING, body: "sigo escribiendo" },
        ),
      ).rejects.toBeInstanceOf(NotFoundError);

      await expect(
        sendMessageCore(
          { id: OWNER },
          { bookingId: BOOKING, body: "y yo también" },
        ),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("esconde las publicaciones del bloqueado de la lista pública", async () => {
      const conBloqueo = await listActiveVehicles({ viewerId: RENTER });
      expect(conBloqueo.items.some((v) => v.id === VEHICLE)).toBe(false);

      // Y sigue visible para todos los demás: bloquear es una decisión personal, no una retirada.
      const sinBloqueo = await listActiveVehicles({ viewerId: ADMIN });
      expect(sinBloqueo.items.some((v) => v.id === VEHICLE)).toBe(true);
    });
  });

  describe("resolución del admin", () => {
    it("no deja resolver a quien no es admin", async () => {
      const [reporte] = await db
        .select()
        .from(contentReports)
        .where(eq(contentReports.status, "open"))
        .limit(1);

      await expect(
        resolveReportCore(
          { id: RENTER, isAdmin: false },
          { reportId: reporte.id, decision: "actioned" },
        ),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it("retira el contenido y suspende al autor en una sola transacción", async () => {
      const [reporte] = await db
        .select()
        .from(contentReports)
        .where(eq(contentReports.status, "open"))
        .limit(1);

      await resolveReportCore(
        { id: ADMIN, isAdmin: true },
        {
          reportId: reporte.id,
          decision: "actioned",
          hideTarget: true,
          suspendOffender: true,
          resolutionNote: "Publicación fraudulenta",
        },
      );

      const [vehiculo] = await db
        .select()
        .from(vehicles)
        .where(eq(vehicles.id, VEHICLE));
      expect(vehiculo.hiddenAt).not.toBeNull();

      const [dueño] = await db.select().from(users).where(eq(users.id, OWNER));
      expect(dueño.suspendedAt).not.toBeNull();

      const [resuelto] = await db
        .select()
        .from(contentReports)
        .where(eq(contentReports.id, reporte.id));
      expect(resuelto.status).toBe("actioned");
      expect(resuelto.resolvedBy).toBe(ADMIN);
    });

    it("el vehículo retirado desaparece de la lista pública para todos", async () => {
      const publica = await listActiveVehicles({});
      expect(publica.items.some((v) => v.id === VEHICLE)).toBe(false);
    });

    it("el guard rechaza a un suspendido, con el motivo real", async () => {
      // `requireActiveUser()` no se puede llamar aquí (necesita cookies() de Next.js), pero la
      // regla que aplica sí: está aislada en `assertNotSuspended` justamente para poder probarla.
      const [dueño] = await db.select().from(users).where(eq(users.id, OWNER));

      expect(() => assertNotSuspended(dueño)).toThrow(AccountSuspendedError);
      expect(() => assertNotSuspended(dueño)).toThrow(
        "Publicación fraudulenta",
      );
    });

    it("la suspensión se puede revertir", async () => {
      await reinstateUserCore({ id: ADMIN, isAdmin: true }, OWNER);

      const [dueño] = await db.select().from(users).where(eq(users.id, OWNER));
      expect(dueño.suspendedAt).toBeNull();
      expect(dueño.suspendedReason).toBeNull();
    });
  });
});
