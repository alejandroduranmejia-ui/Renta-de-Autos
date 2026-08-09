import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { pedir } from "@/lib/api";
import { env } from "@/lib/env";
import { perfilSchema } from "@/lib/schemas";
import { useSession } from "@/session/session-provider";
import { type Paleta, colores, espaciado, radio, tipografia } from "@/theme";

// Pantalla de Cuenta.
//
// Reúne las tres cosas que la App Store exige que el usuario encuentre sin ayuda:
//
//   * eliminar la cuenta (guideline 5.1.1(v)), sin pasar por soporte;
//   * gestionar a quién bloqueó (1.2, pieza 3);
//   * contactar al desarrollador (1.2, pieza 5).
//
// En esta tanda están el perfil, el soporte, los legales y cerrar sesión. El borrado y la lista de
// bloqueados —que tienen su endpoint listo en la API— llegan con la siguiente, junto al resto de
// pantallas del arrendatario.

const SOPORTE = "soporte@rentadevehiculos.example";

export default function Cuenta() {
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);
  const { cerrarSesion } = useSession();

  const { data: perfil, isPending } = useQuery({
    queryKey: ["perfil"],
    queryFn: () => pedir("/perfil", perfilSchema),
  });

  if (isPending) {
    return (
      <View style={s.centrado}>
        <ActivityIndicator color={paleta.primario} />
      </View>
    );
  }

  return (
    <ScrollView style={s.pantalla} contentContainerStyle={s.contenido}>
      <View style={s.tarjeta}>
        <Text style={s.nombre}>{perfil?.nombre}</Text>
        <Text style={s.correo}>{perfil?.correo}</Text>

        {/* Sin esta explicación, quien entró con Apple ocultando su correo cree que la app le
            inventó una dirección. */}
        {perfil?.correoEsAliasApple && (
          <Text style={s.nota}>
            Entraste con Apple ocultando tu correo. Esa dirección es un alias de
            reenvío: lo que nos escribas llega igual.
          </Text>
        )}
      </View>

      {perfil?.suspendido && (
        <View style={s.aviso}>
          <Text style={s.avisoTitulo}>Cuenta suspendida</Text>
          <Text style={s.nota}>
            {perfil.motivoSuspension ??
              "Tu cuenta está suspendida por incumplir las normas de la comunidad."}{" "}
            Puedes seguir consultando tu información. Si crees que es un error,
            escríbenos.
          </Text>
        </View>
      )}

      <Text style={s.seccion}>Soporte</Text>
      <Pressable
        style={s.fila}
        onPress={() => Linking.openURL(`mailto:${SOPORTE}`)}
      >
        <Text style={s.filaTexto}>Escribir a soporte</Text>
        <Text style={s.filaDetalle}>{SOPORTE}</Text>
      </Pressable>
      <Text style={s.nota}>
        Revisamos cada reporte de contenido en menos de 24 horas.
      </Text>

      <Text style={s.seccion}>Legal</Text>
      <Pressable
        style={s.fila}
        onPress={() =>
          Linking.openURL(`${env.EXPO_PUBLIC_API_URL}/legal/privacidad`)
        }
      >
        <Text style={s.filaTexto}>Política de tratamiento de datos</Text>
      </Pressable>
      <Pressable
        style={s.fila}
        onPress={() =>
          Linking.openURL(`${env.EXPO_PUBLIC_API_URL}/legal/terminos`)
        }
      >
        <Text style={s.filaTexto}>Términos y normas de la comunidad</Text>
      </Pressable>

      <Pressable style={s.botonSecundario} onPress={cerrarSesion}>
        <Text style={s.textoSecundario}>Cerrar sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: paleta.fondo },
    contenido: { padding: espaciado.lg, gap: espaciado.md },
    centrado: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: paleta.fondo,
    },
    tarjeta: {
      backgroundColor: paleta.superficie,
      borderRadius: radio.tarjeta,
      borderWidth: 1,
      borderColor: paleta.borde,
      padding: espaciado.lg,
      gap: espaciado.xs,
    },
    nombre: {
      fontSize: tipografia.lg,
      fontWeight: "600",
      color: paleta.texto,
    },
    correo: { fontSize: tipografia.sm, color: paleta.textoApagado },
    nota: {
      fontSize: tipografia.xs,
      color: paleta.textoApagado,
      lineHeight: 18,
    },
    aviso: {
      borderWidth: 1,
      borderColor: paleta.destructivo,
      borderRadius: radio.tarjeta,
      padding: espaciado.lg,
      gap: espaciado.xs,
    },
    avisoTitulo: {
      color: paleta.destructivo,
      fontWeight: "600",
      fontSize: tipografia.base,
    },
    seccion: {
      fontSize: tipografia.sm,
      fontWeight: "600",
      color: paleta.textoApagado,
      marginTop: espaciado.md,
      textTransform: "uppercase",
    },
    fila: {
      backgroundColor: paleta.superficie,
      borderRadius: radio.control,
      borderWidth: 1,
      borderColor: paleta.borde,
      padding: espaciado.lg,
      gap: espaciado.xs,
    },
    filaTexto: { fontSize: tipografia.base, color: paleta.texto },
    filaDetalle: { fontSize: tipografia.xs, color: paleta.textoApagado },
    botonSecundario: {
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
      marginTop: espaciado.xl,
    },
    textoSecundario: { color: paleta.destructivo, fontSize: tipografia.base },
  });
}
