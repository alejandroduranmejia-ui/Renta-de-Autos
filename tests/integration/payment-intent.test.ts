import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { bookings, users, vehicles } from "@/lib/db/schema";
import { ConflictError } from "@/server/bookings/service";
import { NotFoundError } from "@/server/errors";
import { createPaymentIntentForBookingCore } from "@/server/payments/payment-intent";

// Pago desde la app con el PaymentSheet nativo.
//
// La creación del PaymentIntent en sí llama a la API real de Stripe y no se prueba aquí — mismo
// criterio que `syncCheckoutSessionCore` y `syncConnectedAccountCore`. Lo que SÍ se prueba, y es lo
// que importa, son las tres puertas que se cruzan **antes** de esa llamada:
//
//   1. la reserva es tuya (404, nunca 403);
//   2. sigue en `held`;
//   3. el hold no expiró.
//
// Cada una de las tres protege dinero real. Si la primera fallara, cualquiera podría generar un
// `client_secret` para la reserva de otro; si la segunda o la tercera fallaran, se podría pagar una
// reserva ya confirmada —cobro doble— o una cuyas fechas ya se liberaron para otro arrendatario.
//
// Que el test llegue hasta la llamada a Stripe y falle ahí sería un falso negativo silencioso, así
// que ninguno de estos casos debe alcanzarla: todos terminan en una excepción antes.

const DUENIO = "aaaaaaaa-9999-0000-0000-000000000001";
const ARRENDATARIO = "aaaaaaaa-9999-0000-0000-000000000002";
const INTRUSO = "aaaaaaaa-9999-0000-0000-000000000003";
const VEHICULO = "aaaaaaaa-9999-1111-0000-000000000001";

const RESERVA_VIGENTE = "aaaaaaaa-9999-2222-0000-000000000001";
const RESERVA_CONFIRMADA = "aaaaaaaa-9999-2222-0000-000000000002";
const RESERVA_EXPIRADA = "aaaaaaaa-9999-2222-0000-000000000003";

// Cada reserva necesita SU PROPIO rango de fechas: `excl_bookings_no_overlap` impide dos reservas
// solapadas sobre el mismo vehículo, y lo hace en la base de datos, así que insertar el fixture a
// mano no lo esquiva. Es exactamente el comportamiento que .claude/rules/database.md describe — el
// código de aplicación nunca es la única barrera — y lo descubrí porque este fixture lo violaba.
function reservaBase(id: string, mes: number) {
  return {
    id,
    vehicleId: VEHICULO,
    renterId: ARRENDATARIO,
    startsAt: new Date(`2032-0${mes}-01T10:00:00Z`),
    endsAt: new Date(`2032-0${mes}-03T10:00:00Z`),
    priceCents: 300_000,
    commissionCents: 30_000,
    depositHoldCents: 100_000,
    currency: "COP",
    timezoneAtBooking: "America/Bogota",
  };
}

describe("PaymentIntent para el PaymentSheet nativo", () => {
  beforeAll(async () => {
    await db.insert(users).values([
      { id: DUENIO, email: `${DUENIO}@test.local`, fullName: "Dueño Pago" },
      {
        id: ARRENDATARIO,
        email: `${ARRENDATARIO}@test.local`,
        fullName: "Arrendatario Pago",
      },
      { id: INTRUSO, email: `${INTRUSO}@test.local`, fullName: "Intruso Pago" },
    ]);

    await db.insert(vehicles).values({
      id: VEHICULO,
      ownerId: DUENIO,
      make: "Pago",
      model: "Fixture",
      year: 2024,
      plate: "PAG-001",
      color: "blanco",
      seats: 5,
      dailyPriceCents: 150_000,
      currency: "COP",
      status: "active",
    });

    const enUnaHora = new Date(Date.now() + 60 * 60 * 1000);
    const haceUnaHora = new Date(Date.now() - 60 * 60 * 1000);

    await db.insert(bookings).values([
      {
        ...reservaBase(RESERVA_VIGENTE, 3),
        status: "held",
        holdExpiresAt: enUnaHora,
      },
      { ...reservaBase(RESERVA_CONFIRMADA, 4), status: "confirmed" },
      {
        ...reservaBase(RESERVA_EXPIRADA, 5),
        status: "held",
        holdExpiresAt: haceUnaHora,
      },
    ]);
  });

  afterAll(async () => {
    await db
      .delete(bookings)
      .where(
        inArray(bookings.id, [
          RESERVA_VIGENTE,
          RESERVA_CONFIRMADA,
          RESERVA_EXPIRADA,
        ]),
      );
    await db.delete(vehicles).where(eq(vehicles.id, VEHICULO));
    await db
      .delete(users)
      .where(inArray(users.id, [DUENIO, ARRENDATARIO, INTRUSO]));
  });

  it("la reserva de otro devuelve 404, no 403", async () => {
    // Un 403 confirmaría que la reserva existe. Peor aún: dejar pasar esto entregaría al intruso un
    // `client_secret` con el que podría pagar —y por tanto confirmar— la reserva ajena.
    await expect(
      createPaymentIntentForBookingCore({ id: INTRUSO }, RESERVA_VIGENTE),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("una reserva inexistente devuelve lo mismo que una ajena", async () => {
    await expect(
      createPaymentIntentForBookingCore(
        { id: ARRENDATARIO },
        "aaaaaaaa-9999-2222-0000-00000000ffff",
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("una reserva ya confirmada no se puede volver a pagar", async () => {
    // Sin esto, reabrir la pantalla de pago de una reserva ya pagada generaría un segundo cobro.
    await expect(
      createPaymentIntentForBookingCore(
        { id: ARRENDATARIO },
        RESERVA_CONFIRMADA,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("un hold expirado no se puede pagar", async () => {
    // Las fechas ya volvieron a estar disponibles para otros: cobrar aquí es cobrar por algo que
    // puede haberse reservado ya.
    await expect(
      createPaymentIntentForBookingCore({ id: ARRENDATARIO }, RESERVA_EXPIRADA),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
