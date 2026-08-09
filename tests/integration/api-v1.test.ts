import { createClient } from "@supabase/supabase-js";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getPerfil } from "@/app/api/v1/perfil/route";
import { GET as getReserva } from "@/app/api/v1/reservas/[id]/route";
import { GET as getReservas } from "@/app/api/v1/reservas/route";
import { GET as getVehiculo } from "@/app/api/v1/vehiculos/[id]/route";
import { GET as getVehiculos } from "@/app/api/v1/vehiculos/route";
import { db } from "@/lib/db";
import { bookings, users, vehicles } from "@/lib/db/schema";
import { env } from "@/lib/env";

// Tests de contrato de la API que consume la app de iPhone.
//
// Lo que protegen no es que los handlers "no revienten": es el **contrato** que el cliente móvil
// compila contra sus propios tipos. La app vive en un proyecto aparte, con sus esquemas
// redeclarados, así que nada del compilador ata las dos partes — estos tests son esa atadura.
//
// Y protegen tres decisiones de seguridad que son fáciles de romper sin darse cuenta:
//
//   1. sin token válido se responde **401 con JSON**, no un redirect a una página HTML de login;
//   2. una reserva ajena devuelve **404 y nunca 403** (.claude/rules/auth-authz.md);
//   3. los endpoints públicos siguen funcionando **sin** token (guideline 5.1.1(v): no exigir
//      cuenta para lo que no la necesita).

const admin = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const anon = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const PASSWORD = "contrasena-de-prueba-123";
const CORREO_A = `api-a-${Date.now()}@test.local`;
const CORREO_B = `api-b-${Date.now()}@test.local`;
const VEHICULO = "ffffffff-1111-0000-0000-000000000001";
const RESERVA = "ffffffff-2222-0000-0000-000000000001";

let idA = "";
let idB = "";
let tokenA = "";
let tokenB = "";

async function crearUsuario(email: string, nombre: string) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: nombre },
  });
  if (error || !data.user) throw error ?? new Error("no se creó el usuario");

  const { data: sesion, error: errorSesion } =
    await anon.auth.signInWithPassword({ email, password: PASSWORD });
  if (errorSesion || !sesion.session) {
    throw errorSesion ?? new Error("no se obtuvo sesión");
  }

  return { id: data.user.id, token: sesion.session.access_token };
}

function pedir(ruta: string, token?: string) {
  return new Request(`http://localhost:3000${ruta}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe("API v1", () => {
  beforeAll(async () => {
    ({ id: idA, token: tokenA } = await crearUsuario(CORREO_A, "Ana Prueba"));
    ({ id: idB, token: tokenB } = await crearUsuario(CORREO_B, "Beto Prueba"));

    // El aprovisionamiento just-in-time crea las filas al primer uso, pero el fixture necesita que
    // existan ya para poder colgar de ellas el vehículo y la reserva.
    await db.insert(users).values([
      { id: idA, email: CORREO_A, fullName: "Ana Prueba" },
      { id: idB, email: CORREO_B, fullName: "Beto Prueba" },
    ]);

    await db.insert(vehicles).values({
      id: VEHICULO,
      ownerId: idB,
      make: "API",
      model: "Fixture",
      year: 2024,
      plate: "API-001",
      color: "gris",
      seats: 5,
      dailyPriceCents: 120_000,
      currency: "COP",
      status: "active",
    });

    // Reserva de B sobre su propio vehículo: A no es parte, así que no debe poder verla.
    await db.insert(bookings).values({
      id: RESERVA,
      vehicleId: VEHICULO,
      renterId: idB,
      startsAt: new Date("2031-01-01T10:00:00Z"),
      endsAt: new Date("2031-01-03T10:00:00Z"),
      status: "confirmed",
      priceCents: 240_000,
      commissionCents: 24_000,
      depositHoldCents: 50_000,
      currency: "COP",
      timezoneAtBooking: "America/Bogota",
    });
  });

  afterAll(async () => {
    await db.delete(bookings).where(eq(bookings.id, RESERVA));
    await db.delete(vehicles).where(eq(vehicles.id, VEHICULO));
    await db.delete(users).where(inArray(users.id, [idA, idB]));
    await admin.auth.admin.deleteUser(idA);
    await admin.auth.admin.deleteUser(idB);
  });

  describe("autenticación", () => {
    it("sin token responde 401 en JSON, no un redirect a HTML", async () => {
      const res = await getPerfil(pedir("/api/v1/perfil"), undefined);

      expect(res.status).toBe(401);
      // Lo que de verdad se protege: un 3xx aquí dejaría al cliente nativo sin poder distinguir
      // "refresca el token" de "esto salió bien".
      expect(res.headers.get("content-type")).toContain("application/json");
      await expect(res.json()).resolves.toMatchObject({
        error: "no_autenticado",
      });
    });

    it("con un token inventado responde 401", async () => {
      const res = await getPerfil(
        pedir("/api/v1/perfil", "no-es-un-jwt"),
        undefined,
      );
      expect(res.status).toBe(401);
    });

    it("con token válido devuelve el perfil propio", async () => {
      const res = await getPerfil(pedir("/api/v1/perfil", tokenA), undefined);

      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toMatchObject({
        id: idA,
        nombre: "Ana Prueba",
        correo: CORREO_A,
        correoEsAliasApple: false,
        suspendido: false,
      });
    });
  });

  describe("endpoints públicos", () => {
    it("el listado de vehículos funciona sin token", async () => {
      // Guideline 5.1.1(v): no se puede exigir cuenta para mirar el catálogo.
      const res = await getVehiculos(pedir("/api/v1/vehiculos"), undefined);

      expect(res.status).toBe(200);
      const cuerpo = await res.json();
      expect(cuerpo).toMatchObject({
        items: expect.any(Array),
        total: expect.any(Number),
        page: expect.any(Number),
        pageCount: expect.any(Number),
      });
    });

    it("rechaza un filtro con forma inválida con 400 y detalles", async () => {
      const res = await getVehiculos(
        pedir("/api/v1/vehiculos?transmision=voladora"),
        undefined,
      );

      expect(res.status).toBe(400);
      await expect(res.json()).resolves.toMatchObject({ error: "validacion" });
    });
  });

  describe("identificadores", () => {
    // Zod 4 endureció `z.uuid()`: exige los bits de versión y variante de la RFC 9562, que Postgres
    // no exige. Los ids del seed (`00000000-…-000000000010`) son válidos en la base y RECHAZADOS por
    // `z.uuid()`, así que con la validación estricta **la cuenta demo que revisa Apple recibiría un
    // 400 en su primera petición**.
    //
    // Este test existe porque ya pasó dos veces: la primera al escribir la API, y la segunda porque
    // un archivo (`reservas/route.ts`) se quedó sin migrar al esquema compartido y solo se descubrió
    // probando por HTTP. Es una regresión silenciosa y barata de reintroducir.
    it("acepta un id con el formato que Postgres acepta, no solo UUID v4 estricto", async () => {
      const idDelSeed = "00000000-0000-0000-0000-000000000010";

      const res = await getVehiculo(pedir(`/api/v1/vehiculos/${idDelSeed}`), {
        params: Promise.resolve({ id: idDelSeed }),
      });

      // 200 si el seed está cargado, 404 si no. Lo que NUNCA debe salir es 400: eso significaría
      // que el id se rechazó por su forma antes de mirar si existe.
      expect(res.status).not.toBe(400);
    });
  });

  describe("aislamiento entre usuarios", () => {
    it("una reserva ajena responde 404, nunca 403", async () => {
      // 403 confirmaría que la reserva existe y convertiría la API en un oráculo de ids.
      const res = await getReserva(
        pedir(`/api/v1/reservas/${RESERVA}`, tokenA),
        {
          params: Promise.resolve({ id: RESERVA }),
        },
      );

      expect(res.status).toBe(404);
      expect(res.status).not.toBe(403);
    });

    it("el dueño de la reserva sí la ve, con su hilo", async () => {
      const res = await getReserva(
        pedir(`/api/v1/reservas/${RESERVA}`, tokenB),
        {
          params: Promise.resolve({ id: RESERVA }),
        },
      );

      expect(res.status).toBe(200);
      const cuerpo = await res.json();
      expect(cuerpo).toMatchObject({
        booking: { id: RESERVA, status: "confirmed" },
        vehicle: { id: VEHICULO },
        counterpart: expect.objectContaining({ id: expect.any(String) }),
        messages: expect.any(Array),
        blocked: false,
      });
    });

    it("cada quien ve solo sus propias reservas", async () => {
      const res = await getReservas(
        pedir("/api/v1/reservas", tokenA),
        undefined,
      );
      const { reservas } = await res.json();

      expect(reservas).toEqual([]);
    });
  });
});
