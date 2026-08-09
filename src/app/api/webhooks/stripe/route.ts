import { type NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { paymentEvents } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { stripe } from "@/lib/stripe";
import { syncCheckoutSessionCore } from "@/server/payments/checkout";
import { syncConnectedAccountCore } from "@/server/payments/connect";
import { syncPaymentIntentCore } from "@/server/payments/payment-intent";

// Verifica la firma contra el cuerpo CRUDO antes de parsear nada — Next.js App Router entrega el
// body sin tocar vía request.text(), así que no hace falta excluir esta ruta de ningún body
// parser (a diferencia del Pages Router). blueprint.md §5, §14.
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  // Stripe entrega eventos de "Tu cuenta" y de "Cuentas conectadas" desde destinos separados,
  // cada uno firmado con su propio secreto — se intenta con el principal primero y, si no
  // coincide, con el de cuentas conectadas (cuando está configurado).
  let event: Stripe.Event;
  try {
    if (!signature) throw new Error("missing signature");
    try {
      event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        env.STRIPE_WEBHOOK_SECRET,
      );
    } catch (primaryError) {
      if (!env.STRIPE_CONNECT_WEBHOOK_SECRET) throw primaryError;
      event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        env.STRIPE_CONNECT_WEBHOOK_SECRET,
      );
    }
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  // Ledger de idempotencia bajo constraint único — un evento repetido falla el insert y no hace
  // nada más, respondiendo 200 igual (los proveedores reintentan por días).
  try {
    await db.insert(paymentEvents).values({
      provider: "stripe",
      externalEventId: event.id,
      type: event.type,
      payload: event as unknown as Record<string, unknown>,
    });
  } catch (err) {
    const cause = (err as { cause?: { code?: string } }).cause;
    if (cause?.code === "23505") {
      return NextResponse.json({ received: true, duplicate: true });
    }
    throw err;
  }

  // Nunca confía en el payload del evento — vuelve a consultar el objeto real a la API.
  if (event.type === "account.updated") {
    const accountId = (event.data.object as Stripe.Account).id;
    await syncConnectedAccountCore(accountId);
  }
  if (event.type === "checkout.session.completed") {
    const sessionId = (event.data.object as Stripe.Checkout.Session).id;
    await syncCheckoutSessionCore(sessionId);
  }
  // El pago desde la app de iPhone no pasa por Checkout: confirma un PaymentIntent directamente
  // desde el PaymentSheet, y con `capture_method: manual` el evento que marca "el dinero ya está
  // retenido" es éste, no `payment_intent.succeeded` —que solo llegaría tras capturar.
  //
  // Sin esta rama la app cobraría de verdad y la reserva se quedaría en `held` hasta expirar: el
  // usuario vería su dinero retenido y su reserva perdida. Es el fallo más caro que puede tener
  // este flujo, y es silencioso.
  if (event.type === "payment_intent.amount_capturable_updated") {
    const paymentIntentId = (event.data.object as Stripe.PaymentIntent).id;
    await syncPaymentIntentCore(paymentIntentId);
  }

  return NextResponse.json({ received: true });
}
