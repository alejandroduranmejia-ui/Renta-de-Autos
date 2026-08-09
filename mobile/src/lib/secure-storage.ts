import * as SecureStore from "expo-secure-store";

// Almacenamiento de la sesión de Supabase en el Keychain de iOS, troceado.
//
// **Por qué troceado, y por qué esto no es una optimización sino un requisito.** SecureStore de iOS
// limita cada valor a 2048 bytes. Una sesión de Supabase incluye el access token (un JWT), el
// refresh token y el objeto `user` completo con sus identidades; medida en este mismo proyecto, la
// de un usuario real ocupa ~2600 bytes. Guardarla de una pieza falla.
//
// Y falla mal: `setItemAsync` avisa por consola y no lanza, así que la sesión simplemente **no se
// guarda**. La app funciona perfectamente durante toda la primera ejecución y expulsa al usuario al
// siguiente arranque, sin ningún error visible. Es el tipo de fallo que se descubre en producción.
//
// **Por qué SecureStore y no AsyncStorage.** AsyncStorage guarda en texto plano dentro del sandbox
// de la app. Un refresh token ahí es una credencial de larga vida legible por cualquiera con acceso
// a un backup sin cifrar del dispositivo. En una app que custodia cédulas y medios de pago, eso no
// es aceptable — y la política de privacidad promete lo contrario.

const TAMANO_TROZO = 1800; // < 2048, con margen para la clave y la codificación del Keychain.
const CLAVE_CONTEO = (clave: string) => `${clave}__trozos`;
const CLAVE_TROZO = (clave: string, i: number) => `${clave}__${i}`;

async function borrarTrozos(clave: string, cuantos: number) {
  const borrados = [];
  for (let i = 0; i < cuantos; i++) {
    borrados.push(SecureStore.deleteItemAsync(CLAVE_TROZO(clave, i)));
  }
  await Promise.all(borrados);
}

async function leerConteo(clave: string): Promise<number> {
  const crudo = await SecureStore.getItemAsync(CLAVE_CONTEO(clave));
  const n = crudo ? Number.parseInt(crudo, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Adaptador de almacenamiento para `@supabase/supabase-js`.
 *
 * La forma (`getItem` / `setItem` / `removeItem` asíncronos) es la que espera la opción
 * `auth.storage` del cliente.
 */
export const secureStorage = {
  async getItem(clave: string): Promise<string | null> {
    const cuantos = await leerConteo(clave);
    if (cuantos === 0) return null;

    const trozos = await Promise.all(
      Array.from({ length: cuantos }, (_, i) =>
        SecureStore.getItemAsync(CLAVE_TROZO(clave, i)),
      ),
    );

    // Si falta un trozo, el valor está corrupto —un borrado a medias, o un cambio de formato entre
    // versiones de la app—. Devolver una sesión truncada haría que Supabase fallara de forma
    // confusa; devolver `null` simplemente pide iniciar sesión otra vez, que es recuperable.
    if (trozos.some((t) => t === null)) {
      await this.removeItem(clave);
      return null;
    }

    return trozos.join("");
  },

  async setItem(clave: string, valor: string): Promise<void> {
    // Los trozos anteriores se borran ANTES de escribir los nuevos: si la sesión nueva ocupa menos
    // trozos que la vieja, los sobrantes quedarían huérfanos y `getItem` los concatenaría con basura
    // de la sesión anterior.
    await borrarTrozos(clave, await leerConteo(clave));

    const trozos: string[] = [];
    for (let i = 0; i < valor.length; i += TAMANO_TROZO) {
      trozos.push(valor.slice(i, i + TAMANO_TROZO));
    }

    await Promise.all(
      trozos.map((trozo, i) =>
        SecureStore.setItemAsync(CLAVE_TROZO(clave, i), trozo),
      ),
    );
    // El conteo se escribe AL FINAL: hasta que existe, `getItem` devuelve null y el peor caso de
    // una escritura interrumpida es tener que iniciar sesión de nuevo, no leer una sesión a medias.
    await SecureStore.setItemAsync(CLAVE_CONTEO(clave), String(trozos.length));
  },

  async removeItem(clave: string): Promise<void> {
    const cuantos = await leerConteo(clave);
    await borrarTrozos(clave, cuantos);
    await SecureStore.deleteItemAsync(CLAVE_CONTEO(clave));
  },
};
