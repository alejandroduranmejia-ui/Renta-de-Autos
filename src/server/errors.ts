// Errores compartidos de la capa de servicio. Cruzar el límite de otro usuario (dueño distinto,
// reserva ajena) siempre se traduce a 404 en la UI/Server Action — nunca 403, que confirmaría que
// el recurso existe (blueprint.md §8).
export class NotFoundError extends Error {}
export class ForbiddenError extends Error {}

// Límite de tasa superado. A diferencia de los dos de arriba, este SÍ se le dice al usuario tal
// cual: no revela nada que no supiera (que él mismo está pidiendo demasiado) y sin el mensaje la
// acción parecería simplemente rota (auditoría del 2026-08-08).
export class TooManyRequestsError extends Error {}

// El filtro de contenido de `src/lib/moderation/filter.ts` rechazó el texto (guideline 1.2 de la
// App Store). El mensaje que llega al usuario dice QUÉ pasó pero nunca QUÉ término saltó: decírselo
// es darle el mapa para reescribir el texto y esquivar el filtro al segundo intento. El término sí
// queda en `audit_log`, para que un humano pueda revisar si el filtro rechaza de más.
export class ContentRejectedError extends Error {}

// El actor está suspendido por moderación. Se distingue de ForbiddenError porque la UI necesita
// explicarlo —un suspendido que no entiende por qué nada le funciona escribe a soporte— y porque en
// la API se traduce a 403, no a 404: aquí no hay nada que ocultar, es su propia cuenta.
export class AccountSuspendedError extends Error {}
