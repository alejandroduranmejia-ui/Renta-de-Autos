/**
 * Iniciales para el avatar de círculo del handoff (nav, ficha del anfitrión, «Tu cuenta»).
 * Vivía duplicado en tres pantallas; con el avatar convertido en elemento de diseño recurrente,
 * una sola definición evita que una de ellas muestre tres letras y las otras dos.
 */
export function initials(fullName: string) {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatPriceCents(cents: number, currency: string) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
