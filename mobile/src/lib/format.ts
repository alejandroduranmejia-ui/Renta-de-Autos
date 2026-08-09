// Formato de moneda y fechas para Colombia.
//
// Los montos viajan en CENTAVOS enteros desde el servidor —regla 8 de CLAUDE.md, ni un `float` para
// dinero en todo el repo— y solo se convierten a decimal aquí, en el borde de la presentación.

export function formatearPrecio(centavos: number, moneda = "COP"): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: moneda,
    // El peso colombiano no usa decimales en la práctica: mostrar "$ 120.000,00" se lee como un
    // error de la app, no como precisión.
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

export function formatearFecha(fecha: Date): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(fecha);
}

export function formatearRango(desde: Date, hasta: Date): string {
  return `${formatearFecha(desde)} – ${formatearFecha(hasta)}`;
}

const ETIQUETA_ESTADO: Record<string, string> = {
  held: "Pendiente de pago",
  confirmed: "Confirmada",
  active: "En curso",
  completed: "Completada",
  cancelled: "Cancelada",
};

export function etiquetaEstado(estado: string): string {
  return ETIQUETA_ESTADO[estado] ?? estado;
}
