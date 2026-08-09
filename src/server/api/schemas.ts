import { z } from "zod";

/**
 * Identificador de recurso. **Usar esto y no `z.uuid()`** en toda la API.
 *
 * Zod 4 endureció `z.uuid()`: además del formato 8-4-4-4-12, exige que los bits de versión y
 * variante cumplan la RFC 9562. Postgres no: su tipo `uuid` acepta cualquier valor de 128 bits en
 * ese formato. Es decir, `z.uuid()` rechaza identificadores que la base almacena sin problema.
 *
 * No es teórico. `scripts/seed.ts` usa ids legibles del estilo
 * `00000000-0000-0000-0000-000000000010`, que Postgres acepta y `z.uuid()` rechaza. Con la
 * validación estricta, **la cuenta demo que revisa Apple recibiría un 400 en su primera petición**
 * — un rechazo por un detalle de validación, no por el producto.
 *
 * `z.guid()` valida el formato y nada más, que es exactamente el contrato de la columna. La
 * autorización real la sigue haciendo la capa de servicio: un id con forma válida que no exista, o
 * que sea de otro usuario, termina en 404 igual.
 */
export const idSchema = z.guid();

/** Params de una ruta dinámica `[id]`. */
export const paramsIdSchema = z.object({ id: idSchema });
