import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View, useColorScheme } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ApiError } from "@/lib/api";
import { SessionProvider, useSession } from "@/session/session-provider";
import { colores } from "@/theme";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Una red celular falla de formas transitorias que en wifi no se ven, así que reintentar vale
      // la pena — pero nunca ante un 401 o un 404: el token no mejora reintentando, y un recurso
      // ajeno seguirá siendo ajeno. Reintentar esos casos solo retrasa el mensaje al usuario.
      retry: (intentos, error) => {
        if (error instanceof ApiError && error.estado < 500) return false;
        return intentos < 2;
      },
      staleTime: 30_000,
    },
  },
});

/**
 * Manda al usuario al grupo de rutas que le corresponde según haya sesión o no.
 *
 * Va en un componente aparte porque necesita `useSession()`, y el proveedor tiene que envolverlo.
 */
function GuardianDeSesion() {
  const { sesion, cargando } = useSession();
  const segmentos = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Mientras se lee el Keychain no se decide nada: redirigir aquí expulsaría al usuario en cada
    // arranque, justo antes de que su sesión guardada termine de cargar.
    if (cargando) return;

    const enAuth = segmentos[0] === "(auth)";

    if (!sesion && !enAuth) {
      router.replace("/iniciar-sesion");
    } else if (sesion && enAuth) {
      router.replace("/");
    }
  }, [sesion, cargando, segmentos, router]);

  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;

  if (cargando) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: paleta.fondo,
        }}
      >
        <ActivityIndicator color={paleta.primario} />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function LayoutRaiz() {
  const esquema = useColorScheme();

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <StatusBar style={esquema === "dark" ? "light" : "dark"} />
          <GuardianDeSesion />
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
