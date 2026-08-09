import { Tabs } from "expo-router";
import { useColorScheme } from "react-native";
import { colores } from "@/theme";

// Tres pestañas, que son las tres cosas que hace la app: encontrar un carro, seguir tus reservas, y
// tu cuenta.
//
// "Cuenta" no es relleno: ahí viven el borrado de cuenta (guideline 5.1.1(v)), la lista de
// bloqueados y el contacto de soporte (guideline 1.2). Que sea una pestaña de primer nivel y no una
// pantalla enterrada es deliberado — el revisor de la App Store busca esas tres cosas y, si no las
// encuentra en pocos toques, rechaza.

export default function LayoutPestanas() {
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: paleta.fondo },
        headerTintColor: paleta.texto,
        tabBarActiveTintColor: paleta.primario,
        tabBarInactiveTintColor: paleta.textoApagado,
        tabBarStyle: {
          backgroundColor: paleta.fondo,
          borderTopColor: paleta.borde,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Explorar" }} />
      <Tabs.Screen name="reservas" options={{ title: "Mis reservas" }} />
      <Tabs.Screen name="cuenta" options={{ title: "Cuenta" }} />
    </Tabs>
  );
}
