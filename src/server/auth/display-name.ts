/**
 * Nombre visible de un usuario recién aprovisionado, derivado de lo que manda el proveedor de
 * identidad.
 *
 * Vive aparte de `guards.ts` por lo mismo que `assertNotSuspended`: `guards.ts` importa
 * `next/headers` y no se puede llamar desde Vitest, y la API de la app de iPhone tiene que aplicar
 * exactamente esta regla al resolver un actor desde un bearer token.
 *
 * **Nunca devuelve el correo.** Hasta el 2026-08-09 el fallback era
 * `full_name ?? name ?? user.email ?? "Usuario"`, y `fullName` es un campo PÚBLICO: se renderiza
 * como `hostFullName` en la ficha del vehículo y como nombre del interlocutor en el chat. Es decir,
 * cualquiera que entrara con un proveedor que no mandara nombre quedaba con su dirección de correo
 * publicada a los demás usuarios, sin haberlo pedido ni saberlo.
 *
 * Sign in with Apple lo hace más visible —el correo puede ser un alias de reenvío privado, y
 * publicar `a1b2c3@privaterelay.appleid.com` como nombre es absurdo además de invasivo— pero el
 * defecto ya existía con Google.
 *
 * El `??` original tampoco bastaba: solo atrapa `null` y `undefined`, así que un `full_name: ""`
 * —que Apple manda cuando el usuario no comparte su nombre— pasaba como nombre válido y dejaba la
 * ficha del anfitrión con el hueco en blanco.
 */

export const NOMBRE_POR_DEFECTO = "Usuario";

/** Dominio de los alias de reenvío de Apple. Un correo así es funcional pero no es el del usuario. */
const APPLE_PRIVATE_RELAY = "@privaterelay.appleid.com";

function primerTextoUtil(...candidatos: unknown[]): string | null {
  for (const candidato of candidatos) {
    if (typeof candidato !== "string") continue;
    const limpio = candidato.trim();
    if (limpio.length > 0) return limpio;
  }
  return null;
}

export function deriveDisplayName(
  metadata: Record<string, unknown> | null,
): string {
  const directo = primerTextoUtil(metadata?.full_name, metadata?.name);
  if (directo) return directo;

  // Apple, en la primera autorización, puede mandar el nombre partido en lugar de `full_name`.
  const compuesto = [metadata?.given_name, metadata?.family_name]
    .filter((parte): parte is string => typeof parte === "string")
    .map((parte) => parte.trim())
    .filter((parte) => parte.length > 0)
    .join(" ");
  if (compuesto.length > 0) return compuesto;

  // Deliberadamente NO se cae al correo. Ver la nota de arriba.
  return NOMBRE_POR_DEFECTO;
}

/**
 * ¿El correo es un alias de reenvío privado de Apple?
 *
 * La pantalla de Cuenta lo usa para explicarle al usuario por qué su correo se ve así, en vez de
 * dejarlo pensando que la app le inventó una dirección.
 */
export function isApplePrivateRelay(email: string | null | undefined): boolean {
  return Boolean(email?.toLowerCase().endsWith(APPLE_PRIVATE_RELAY));
}

/**
 * ¿Hay que pedirle a esta persona que ponga su nombre?
 *
 * Apple manda el nombre **solo en la primera autorización**. Si esa primera vez falla, o si el
 * usuario eligió no compartirlo, se queda en el genérico para siempre — y en un marketplace donde
 * alguien va a entregar su carro, "Usuario" no basta. La pantalla de Cuenta lo pide.
 */
export function necesitaNombreReal(fullName: string): boolean {
  return fullName.trim() === NOMBRE_POR_DEFECTO || fullName.trim().length === 0;
}
