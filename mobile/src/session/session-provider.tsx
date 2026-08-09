import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

// Estado de sesión de la app. Lo consume el layout raíz para decidir a qué grupo de rutas mandar al
// usuario, y `api.ts` para adjuntar el token.

type EstadoSesion = {
  sesion: Session | null;
  /** `true` hasta que se sabe si hay sesión guardada. Distinto de "no hay sesión". */
  cargando: boolean;
  cerrarSesion: () => Promise<void>;
};

const SessionContext = createContext<EstadoSesion | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let cancelado = false;

    // `onAuthStateChange` dispara una primera vez con el estado ya resuelto —incluida la sesión
    // rehidratada desde el Keychain— y de nuevo ante cualquier cambio. Es la forma correcta de
    // esperar: un `getSession()` suelto puede resolver con `null` mientras la lectura del
    // almacenamiento sigue en curso, y eso expulsaría al usuario en cada arranque.
    const { data } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
      if (cancelado) return;
      setSesion(nuevaSesion);
      setCargando(false);
    });

    return () => {
      cancelado = true;
      data.subscription.unsubscribe();
    };
  }, []);

  const valor = useMemo<EstadoSesion>(
    () => ({
      sesion,
      cargando,
      cerrarSesion: async () => {
        // `scope: "global"` revoca el refresh token en el servidor, no solo en este dispositivo.
        // Para una app que custodia documentos de identidad, "cerrar sesión" tiene que significar
        // que el token guardado deja de servir aunque alguien extraiga el Keychain después.
        await supabase.auth.signOut({ scope: "global" });
      },
    }),
    [sesion, cargando],
  );

  return (
    <SessionContext.Provider value={valor}>{children}</SessionContext.Provider>
  );
}

export function useSession(): EstadoSesion {
  const contexto = useContext(SessionContext);
  if (!contexto) {
    throw new Error("useSession debe usarse dentro de <SessionProvider>.");
  }
  return contexto;
}
