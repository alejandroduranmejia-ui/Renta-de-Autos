import * as AppleAuthentication from "expo-apple-authentication";
import { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { env } from "@/lib/env";
import { supabase } from "@/lib/supabase";
import { colores, espaciado, type Paleta, radio, tipografia } from "@/theme";

// Inicio de sesión.
//
// Sign in with Apple es OBLIGATORIO por la guideline 4.8 —se activa porque la app ofrece login de
// terceros— y además tiene que aparecer **no menos prominente** que las demás opciones. Por eso va
// primero y con el botón nativo de Apple, que es el único que cumple sus directrices de marca.
//
// El botón solo se pinta en iOS: `AppleAuthentication` no existe en Android, y renderizarlo ahí
// revienta. En este proyecto iOS es el único objetivo, pero la comprobación evita una sorpresa si
// algún día se abre Android.

export default function IniciarSesion() {
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);

  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function conCorreo() {
    setOcupado(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: correo.trim(),
      password: contrasena,
    });
    // No se navega a ninguna parte: `onAuthStateChange` avisa al proveedor de sesión y el guardián
    // del layout raíz mueve al usuario. Navegar aquí además duplicaría esa decisión en dos sitios.
    if (err) setError("Correo o contraseña incorrectos.");
    setOcupado(false);
  }

  async function conApple() {
    setError(null);
    try {
      const credencial = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credencial.identityToken) {
        setError("Apple no devolvió un token. Inténtalo de nuevo.");
        return;
      }

      // `signInWithIdToken` y no `signInWithOAuth`: el token ya lo emitió el sistema operativo, así
      // que no hace falta abrir ningún navegador. Ése es justamente el flujo nativo que la
      // guideline 4.2 espera ver, en vez de una vista web incrustada.
      const { error: err } = await supabase.auth.signInWithIdToken({
        provider: "apple",
        token: credencial.identityToken,
      });
      if (err) setError("No pudimos iniciar sesión con Apple.");
    } catch (e) {
      // Cancelar la hoja de Apple lanza con este código. No es un error que mostrar: el usuario
      // sabe perfectamente que acaba de cancelar.
      if ((e as { code?: string }).code === "ERR_REQUEST_CANCELED") return;
      setError("No pudimos iniciar sesión con Apple.");
    }
  }

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={s.contenido}>
        <Text style={s.titulo}>Renta de Vehículos</Text>
        <Text style={s.subtitulo}>
          Entra para reservar un carro o publicar el tuyo.
        </Text>

        {error && (
          <Text style={s.error} accessibilityRole="alert">
            {error}
          </Text>
        )}

        {Platform.OS === "ios" && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={
              AppleAuthentication.AppleAuthenticationButtonType.CONTINUE
            }
            buttonStyle={
              esquema === "dark"
                ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
            }
            cornerRadius={radio.control}
            style={s.botonApple}
            onPress={conApple}
          />
        )}

        <View style={s.separador}>
          <View style={s.linea} />
          <Text style={s.textoSeparador}>o con tu correo</Text>
          <View style={s.linea} />
        </View>

        <TextInput
          style={s.campo}
          placeholder="Correo"
          placeholderTextColor={paleta.textoApagado}
          value={correo}
          onChangeText={setCorreo}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
        />
        <TextInput
          style={s.campo}
          placeholder="Contraseña"
          placeholderTextColor={paleta.textoApagado}
          value={contrasena}
          onChangeText={setContrasena}
          secureTextEntry
          autoComplete="current-password"
        />

        <Pressable
          style={s.botonPrimario}
          onPress={conCorreo}
          disabled={ocupado || !correo || !contrasena}
        >
          {ocupado ? (
            <ActivityIndicator color={paleta.fondo} />
          ) : (
            <Text style={s.textoBotonPrimario}>Iniciar sesión</Text>
          )}
        </Pressable>

        {/* La guideline 1.2 exige que quien crea una cuenta acepte unas normas con tolerancia cero
            al contenido objetable, y que esa aceptación sea visible. Los documentos se abren en el
            navegador: son texto legal largo, y mantenerlos en la web evita tener dos versiones que
            puedan divergir. */}
        <Text style={s.legal}>
          Al continuar aceptas los{" "}
          <Text
            style={s.enlace}
            onPress={() =>
              Linking.openURL(`${env.EXPO_PUBLIC_API_URL}/legal/terminos`)
            }
          >
            términos y las normas de la comunidad
          </Text>
          , que incluyen tolerancia cero con el contenido objetable, y la{" "}
          <Text
            style={s.enlace}
            onPress={() =>
              Linking.openURL(`${env.EXPO_PUBLIC_API_URL}/legal/privacidad`)
            }
          >
            política de tratamiento de datos
          </Text>
          .
        </Text>
      </View>
    </SafeAreaView>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: paleta.fondo },
    contenido: {
      flex: 1,
      justifyContent: "center",
      padding: espaciado.xl,
      gap: espaciado.md,
    },
    titulo: {
      fontSize: tipografia.display,
      fontWeight: "700",
      color: paleta.texto,
    },
    subtitulo: {
      fontSize: tipografia.base,
      color: paleta.textoApagado,
      marginBottom: espaciado.lg,
    },
    error: {
      color: paleta.destructivo,
      fontSize: tipografia.sm,
    },
    botonApple: { height: 48 },
    separador: {
      flexDirection: "row",
      alignItems: "center",
      gap: espaciado.md,
      marginVertical: espaciado.sm,
    },
    linea: { flex: 1, height: 1, backgroundColor: paleta.borde },
    textoSeparador: { color: paleta.textoApagado, fontSize: tipografia.xs },
    campo: {
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      paddingHorizontal: espaciado.lg,
      paddingVertical: espaciado.md,
      fontSize: tipografia.base,
      color: paleta.texto,
      backgroundColor: paleta.superficie,
    },
    botonPrimario: {
      backgroundColor: paleta.primario,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
      marginTop: espaciado.sm,
    },
    textoBotonPrimario: {
      color: "#ffffff",
      fontSize: tipografia.base,
      fontWeight: "600",
    },
    legal: {
      fontSize: tipografia.xs,
      color: paleta.textoApagado,
      textAlign: "center",
      marginTop: espaciado.lg,
      lineHeight: 18,
    },
    enlace: { color: paleta.primario, textDecorationLine: "underline" },
  });
}
