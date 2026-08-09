import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import { createPaymentIntentForBookingCore } from "@/server/payments/payment-intent";

export { OPTIONS } from "@/server/api/handler";

/**
 * Prepara el pago de una reserva para el PaymentSheet nativo.
 *
 * La app llama esto al abrir la pantalla de pago y pasa el `clientSecret` a `initPaymentSheet` de
 * `@stripe/stripe-react-native`. A partir de ahí el dinero lo mueve Stripe directamente con el
 * dispositivo; este servidor no vuelve a intervenir hasta que llega el webhook.
 *
 * **La reserva NO se confirma con la respuesta de esta llamada.** Que el PaymentSheet diga "listo"
 * en el teléfono no es prueba de que el dinero esté retenido: quien decide eso es
 * `payment_intent.amount_capturable_updated`, verificado contra la API de Stripe. Si la app
 * marcara la reserva como confirmada por su cuenta, bastaría un cliente modificado para reservar
 * sin pagar.
 */
export const POST = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);

    // Holgado: reabrir la hoja de pago tras un fallo de red es normal, y la clave de idempotencia
    // hace que esos reintentos devuelvan el mismo PaymentIntent en vez de crear basura en Stripe.
    await limitarPorActor("pago", actor.id, 20, 3600);

    return ok(await createPaymentIntentForBookingCore(actor, id));
  },
);
