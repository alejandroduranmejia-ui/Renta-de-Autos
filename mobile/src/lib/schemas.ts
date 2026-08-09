import { z } from "zod";

// Contratos de las respuestas de `/api/v1`.
//
// Esta app vive en un proyecto separado del servidor —Expo fija su propia versión de React y
// mezclarlos en un solo `node_modules` es una pelea de versiones garantizada—, así que **nada del
// compilador ata estos tipos con los del servidor**. La atadura son los tests de contrato de
// `tests/integration/api-v1.test.ts`, que afirman la forma de cada respuesta desde el otro lado.
//
// Por eso se parsea con Zod y no se hace `as Respuesta`: un cast confía; un parse comprueba. Si el
// servidor cambia un campo, la app falla en el borde con un mensaje que dice qué campo, en vez de
// reventar tres pantallas más adentro con un `undefined is not an object`.

/** Fecha ISO que llega como texto en JSON y se usa como `Date`. */
const fechaISO = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

export const perfilSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  correo: z.string(),
  avatarUrl: z.string().nullable(),
  correoEsAliasApple: z.boolean(),
  esAdmin: z.boolean(),
  suspendido: z.boolean(),
  motivoSuspension: z.string().nullable(),
});
export type Perfil = z.infer<typeof perfilSchema>;

export const vehiculoListadoSchema = z.object({
  id: z.string(),
  make: z.string(),
  model: z.string(),
  year: z.number(),
  color: z.string(),
  seats: z.number(),
  dailyPriceCents: z.number(),
  currency: z.string(),
  zone: z.string().nullable(),
  vehicleType: z.string().nullable(),
  transmission: z.string().nullable(),
  fuelType: z.string().nullable(),
  photoUrl: z.string().nullable(),
});
export type VehiculoListado = z.infer<typeof vehiculoListadoSchema>;

export const paginaVehiculosSchema = z.object({
  items: z.array(vehiculoListadoSchema),
  total: z.number(),
  page: z.number(),
  perPage: z.number(),
  pageCount: z.number(),
});
export type PaginaVehiculos = z.infer<typeof paginaVehiculosSchema>;

export const zonasSchema = z.object({ zonas: z.array(z.string()) });

export const reservaListadaSchema = z.object({
  id: z.string(),
  status: z.string(),
  startsAt: fechaISO,
  endsAt: fechaISO,
  holdExpiresAt: fechaISO.nullable(),
  priceCents: z.number(),
  depositHoldCents: z.number(),
  currency: z.string(),
  vehicleId: z.string(),
  vehicleName: z.string(),
  photoUrl: z.string().nullable(),
});
export type ReservaListada = z.infer<typeof reservaListadaSchema>;

export const misReservasSchema = z.object({
  reservas: z.array(reservaListadaSchema),
});

export const mensajeSchema = z.object({
  id: z.string(),
  senderId: z.string(),
  // `null` cuando un moderador lo retiró: el cuerpo nunca sale del servidor (guideline 1.2).
  body: z.string().nullable(),
  hidden: z.boolean(),
  createdAt: fechaISO,
});
export type Mensaje = z.infer<typeof mensajeSchema>;

export const hiloReservaSchema = z.object({
  booking: z.object({
    id: z.string(),
    status: z.string(),
    startsAt: fechaISO,
    endsAt: fechaISO,
    priceCents: z.number(),
    depositHoldCents: z.number(),
    currency: z.string(),
  }),
  vehicle: z.object({
    id: z.string(),
    make: z.string(),
    model: z.string(),
  }),
  counterpart: z.object({
    id: z.string(),
    fullName: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  messages: z.array(mensajeSchema),
  /** Hay un bloqueo entre las partes: el hilo se ve, pero no admite mensajes nuevos. */
  blocked: z.boolean(),
});
export type HiloReserva = z.infer<typeof hiloReservaSchema>;

export const pagoSchema = z.object({
  clientSecret: z.string(),
  publishableKey: z.string(),
  montoCentavos: z.number(),
  moneda: z.string(),
  precioCentavos: z.number(),
  depositoCentavos: z.number(),
});
export type Pago = z.infer<typeof pagoSchema>;

export const reporteCreadoSchema = z.object({
  reporteId: z.string(),
  estado: z.string(),
});

export const bloqueoSchema = z.object({ bloqueado: z.boolean() });

export const vehiculoDetalleSchema = z.object({
  vehiculo: z.object({
    id: z.string(),
    make: z.string(),
    model: z.string(),
    year: z.number(),
    color: z.string(),
    seats: z.number(),
    dailyPriceCents: z.number(),
    currency: z.string(),
    description: z.string().nullable(),
    zone: z.string().nullable(),
    pickupNotes: z.string().nullable(),
    vehicleType: z.string().nullable(),
    transmission: z.string().nullable(),
    fuelType: z.string().nullable(),
    features: z.array(z.string()),
    photoUrls: z.array(z.string()),
    host: z.object({
      id: z.string(),
      fullName: z.string(),
      avatarUrl: z.string().nullable(),
      memberSince: fechaISO,
      completedTrips: z.number(),
    }),
    verification: z.object({
      identityApproved: z.boolean(),
      documentsApproved: z.boolean(),
    }),
  }),
  /** Días ocupados, en formato `YYYY-MM-DD`. */
  fechasNoDisponibles: z.array(z.string()),
});
export type VehiculoDetalle = z.infer<typeof vehiculoDetalleSchema>;

export const reservaCreadaSchema = z.object({
  reserva: z.object({ id: z.string(), status: z.string() }),
});

export const mensajeCreadoSchema = z.object({
  mensaje: z.object({ id: z.string() }),
});

export const cuentaEliminadaSchema = z.object({ eliminada: z.boolean() });

export const bloqueadosSchema = z.object({
  bloqueados: z.array(
    z.object({
      id: z.string(),
      fullName: z.string(),
      avatarUrl: z.string().nullable(),
      blockedAt: fechaISO,
    }),
  ),
});

export const estadoCuentaSchema = z.object({
  puedeEliminar: z.boolean(),
  impedimento: z
    .object({ reason: z.literal("active_bookings"), count: z.number() })
    .nullable(),
});

/** Motivos de reporte que acepta el servidor (guideline 1.2). */
export const MOTIVOS_REPORTE = [
  "spam",
  "fraude",
  "contenido_sexual",
  "acoso",
  "violencia",
  "datos_personales",
  "otro",
] as const;
export type MotivoReporte = (typeof MOTIVOS_REPORTE)[number];
