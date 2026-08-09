import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import { env } from "@/lib/env";
import { secureStorage } from "@/lib/secure-storage";

// Único cliente de Supabase de la app. Se usa para DOS cosas y ninguna más:
//
//   1. autenticación (correo, Google, Sign in with Apple) — de aquí sale el access token que
//      `api.ts` manda como bearer;
//   2. Realtime, para el chat de una reserva.
//
// **Nunca para leer o escribir datos de negocio.** Eso pasa por `/api/v1`, que aplica la misma
// autorización, el mismo filtro de contenido y los mismos bloqueos que la web. Consultar Postgres
// directamente desde la app dejaría toda esa lógica fuera del camino y confiaría solo en RLS.

export const supabase = createClient(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      // En una app nativa no hay URL de la que leer los parámetros de OAuth: el callback llega por
      // deep link y lo maneja `session-provider.tsx`.
      detectSessionInUrl: false,
    },
  },
);

// El refresco automático de token corre con un temporizador, y iOS congela los temporizadores de
// una app en segundo plano. Sin esto, volver a la app tras un rato la deja con un token vencido
// hasta que algo dispare un refresco — y mientras tanto la API responde 401 y el usuario ve
// pantallas vacías sin explicación.
AppState.addEventListener("change", (estado) => {
  if (estado === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
