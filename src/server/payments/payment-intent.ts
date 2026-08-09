import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { stripe } from "@/lib/stripe";
import { ConflictError } from "@/server/bookings/service";
import { NotFoundError } from "@/server/errors";
import { applyCheckoutCompletion } from "@/server/payments/checkout";

// Pago desde la app de iPhone, con el PaymentSheet nativo de Stripe.
//
// **Por qué no se reutiliza el Checkout hospedado de la web.** Funcionaría —abrir su URL en un
// navegador dentro de la app es legal—, pero saca al usuario de la aplicación en el momento más
// delicado del flujo, y ese salto es justo el tipo de cosa que alimenta un rechazo por la guideline
// 4.2 ("minimum functionality"): refuerza la impresión de que la app es un envoltorio de la web. El
// PaymentSheet es una hoja nativa, con Apple Pay incluido, y no sale de la app.
//
// **Por qué el pago NO va por compras dentro de la app.** Rentar un vehículo es un servicio que se
// consume en el mundo real, así que la guideline 3.1.5(a) ("Goods and Services Outside of the App")
// **obliga** a usar un método distinto del IAP. Stripe no es una elección de conveniencia: usar IAP
// aquí sería el incumplimiento. Esto va escrito en las notas de revisión, porque es un motivo
// frecuente de rechazo por confusión del revisor.
//
// Lo que NO cambia respecto de la web, y no debe cambiar: captura manual del total (precio +
// depósito), montos derivados de la reserva y nunca del cliente, y confirmación del estado
// únicamente por webhook (.claude/rules/payments.md).

export class StripeNotConfiguredError extends Error {}

type Actor = { id: string };

/**
 * Prepara el pago de una reserva y devuelve lo que el PaymentSheet necesita.
 *
 * El `client_secret` es lo único sensible que sale de aquí, y solo sirve para confirmar **este**
 * PaymentIntent: no permite leer datos de la cuenta ni crear cobros nuevos. Los montos se toman de
 * la fila de `bookings` —calculados en `createBookingCore`— y jamás del cuerpo de la petición: un
 * cliente que pudiera proponer el importe podría pagar mil pesos por una renta de un millón.
 *
 * Sin Customer ni ephemeral key a propósito: el PaymentSheet los pide solo para guardar tarjetas, y
 * la web tampoco las guarda. Añadirlos exigiría una columna `stripe_customer_id` en `users` y
 * dejaría móvil y web con comportamientos distintos sobre el mismo medio de pago. Si algún día se
 * quiere "pagar con la tarjeta de siempre", ése es el trabajo — no un parámetro más.
 */
export async function createPaymentIntentForBookingCore(
  actor: Actor,
  bookingId: string,
) {
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  // Mismas tres comprobaciones que el Checkout de la web, y en el mismo orden. 404 y nunca 403 para
  // una reserva ajena (.claude/rules/auth-authz.md).
  if (!booking || booking.renterId !== actor.id) {
    throw new NotFoundError("Reserva no encontrada.");
  }
  if (booking.status !== "held") {
    throw new ConflictError("Esta reserva ya no está disponible para pago.");
  }
  if (booking.holdExpiresAt && booking.holdExpiresAt < new Date()) {
    throw new ConflictError("La reserva expiró antes de completar el pago.");
  }

  // La comprobación de configuración va DESPUÉS de autorizar, no antes (CLAUDE.md, regla 7:
  // autorizar antes de trabajar). Al revés, una reserva ajena respondería "faltan las claves de
  // Stripe" en vez de 404 — un mensaje sobre el estado interno del servidor a quien no tenía
  // derecho ni a saber que la reserva existe.
  if (!env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
    throw new StripeNotConfiguredError(
      "Falta configurar NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY para los pagos desde la app.",
    );
  }

  const paymentIntent = await stripe.paymentIntents.create(
    {
      amount: booking.priceCents + booking.depositHoldCents,
      currency: booking.currency.toLowerCase(),
      // El depósito se RETIENE, no se cobra. Solo el precio se captura al completar la renta, y el
      // depósito únicamente ante un reporte de daño explícito (.claude/rules/payments.md).
      capture_method: "manual",
      // El webhook lee el `bookingId` de aquí para saber qué reserva confirmar. Sin esto, un
      // PaymentIntent pagado quedaría huérfano y la reserva nunca pasaría a `confirmed`.
      metadata: { bookingId },
      automatic_payment_methods: { enabled: true },
    },
    {
      // Reintentar el pago —porque la red se cayó, o porque el usuario cerró la hoja y volvió a
      // entrar— no debe crear un PaymentIntent nuevo cada vez. Con esta clave Stripe devuelve el
      // mismo, y el usuario retoma donde estaba en vez de dejar intentos abandonados.
      //
      // Las claves de idempotencia de Stripe caducan a las 24 horas; los holds expiran mucho antes,
      // así que ninguna reserva vive lo bastante para verse afectada.
      idempotencyKey: `booking-pi-${bookingId}`,
    },
  );

  if (!paymentIntent.client_secret) {
    throw new ConflictError("No se pudo iniciar el pago. Inténtalo de nuevo.");
  }

  return {
    clientSecret: paymentIntent.client_secret,
    publishableKey: env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    montoCentavos: paymentIntent.amount,
    moneda: booking.currency,
    // Desglose para que la hoja de pago pueda explicar qué se cobra y qué se retiene. Que el
    // usuario vea "se retiene un depósito" ANTES de pagar evita la disputa posterior.
    precioCentavos: booking.priceCents,
    depositoCentavos: booking.depositHoldCents,
  };
}

/**
 * Confirma la reserva a partir de un PaymentIntent ya pagado. Lo llama el webhook.
 *
 * Vuelve a consultar el PaymentIntent a la API de Stripe en vez de creer al payload del evento
 * (.claude/rules/payments.md): un webhook es un mensaje que llega por la red y su cuerpo no es
 * autoridad sobre si el dinero está realmente retenido.
 *
 * Escribe a través de `applyCheckoutCompletion`, la misma función que usa el flujo web. Eso importa
 * más de lo que parece: es la que deriva los montos de la reserva, la que inserta en `charges` bajo
 * `uq_charges_booking_id` y la que hace que un evento repetido no cobre dos veces. Duplicar esa
 * lógica para el flujo móvil habría sido la forma segura de que un día divergieran.
 */
export async function syncPaymentIntentCore(paymentIntentId: string) {
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  const bookingId = paymentIntent.metadata?.bookingId;
  if (!bookingId) return null;

  // `requires_capture` es el estado que alcanza un PaymentIntent de captura manual cuando el dinero
  // ya está retenido en la tarjeta. `succeeded` no se espera aquí —eso sería una captura ya hecha—
  // pero se acepta para no dejar una reserva sin confirmar si alguien captura desde el panel de
  // Stripe antes de que llegue este evento.
  if (
    paymentIntent.status !== "requires_capture" &&
    paymentIntent.status !== "succeeded"
  ) {
    return null;
  }

  return applyCheckoutCompletion(bookingId, paymentIntent.id);
}
