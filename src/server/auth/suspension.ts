import { AccountSuspendedError } from "@/server/errors";

/**
 * La comprobación de suspensión, aislada de Next.js.
 *
 * Vive aparte de `guards.ts` por dos razones concretas:
 *
 *  1. `guards.ts` importa `next/headers` y `next/navigation`, así que sus funciones no se pueden
 *     llamar desde un test de Vitest — no hay request context. Esta sí, y es la regla que de verdad
 *     decide si alguien expulsado puede seguir escribiendo (guideline 1.2 de la App Store).
 *  2. La API de la app de iPhone resuelve al actor desde un `Authorization: Bearer`, no desde una
 *     cookie, pero tiene que aplicar exactamente esta misma regla. Un solo sitio la define.
 */
export function assertNotSuspended(actor: {
  suspendedAt: Date | null;
  suspendedReason: string | null;
}) {
  if (actor.suspendedAt) {
    throw new AccountSuspendedError(
      actor.suspendedReason ??
        "Tu cuenta está suspendida por incumplir las normas de la comunidad.",
    );
  }
}
