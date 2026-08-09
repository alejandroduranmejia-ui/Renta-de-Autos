import { z } from "zod";

// Configuración de la app, validada al arrancar. Mismo criterio que `src/lib/env.ts` de la web:
// se parsea una sola vez y ningún otro archivo lee `process.env`.
//
// Las variables llevan el prefijo `EXPO_PUBLIC_` porque Expo las incrusta en el bundle en tiempo de
// build. Eso significa que **cualquiera puede leerlas descompilando la app**, así que aquí solo
// pueden vivir valores públicos:
//
//   * la URL de la API — es pública por definición;
//   * la anon key de Supabase — está diseñada para ir en clientes; lo que protege los datos son las
//     políticas RLS y la autorización del servidor, no el secreto de esta clave.
//
// La clave publicable de Stripe NO está aquí a propósito: la sirve la API junto con el
// `clientSecret` del pago. Así apuntar la app a otro entorno no puede dejarla usando la clave del
// entorno anterior.

const envSchema = z.object({
  EXPO_PUBLIC_API_URL: z.url({
    message: "EXPO_PUBLIC_API_URL debe ser una URL completa, con esquema.",
  }),
  EXPO_PUBLIC_SUPABASE_URL: z.url(),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const resultado = envSchema.safeParse({
  // Se escriben una a una y no con `process.env` completo: Expo solo sustituye los accesos
  // literales `process.env.EXPO_PUBLIC_X` en el bundle. Un acceso dinámico devuelve undefined en el
  // dispositivo aunque funcione en Node.
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

if (!resultado.success) {
  // Fallar aquí, al importar, es mucho mejor que fallar en la primera petición: el error aparece al
  // abrir la app y dice exactamente qué falta, en vez de manifestarse como una pantalla en blanco.
  const detalle = resultado.error.issues
    .map((i) => `  ${i.path.join(".")}: ${i.message}`)
    .join("\n");
  throw new Error(
    `Configuración inválida. Revisa mobile/.env:\n${detalle}`,
  );
}

export const env = resultado.data;
