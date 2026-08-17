import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { pedir } from "@/lib/api";
import { env } from "@/lib/env";
import {
  bloqueadosSchema,
  bloqueoSchema,
  cuentaEliminadaSchema,
  estadoCuentaSchema,
  perfilSchema,
} from "@/lib/schemas";
import { useSession } from "@/session/session-provider";
import { colores, espaciado, type Paleta, radio, tipografia } from "@/theme";

// Pantalla de Cuenta.
//
// Reúne las tres cosas que la App Store exige que el usuario encuentre sin ayuda, y las tres están
// aquí porque el revisor las busca y, si no las encuentra en pocos toques, rechaza sin mirar nada
// más:
//
//   * eliminar la cuenta (guideline 5.1.1(v)), sin pasar por soporte;
//   * gestionar a quién bloqueó (1.2, pieza 3);
//   * contactar al desarrollador (1.2, pieza 5).

const SOPORTE = "soporte@rentadevehiculos.example";
const PALABRA = "ELIMINAR";

export default function Cuenta() {
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);
  const qc = useQueryClient();
  const { cerrarSesion } = useSession();

  const [confirmando, setConfirmando] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");

  const { data: perfil, isPending } = useQuery({
    queryKey: ["perfil"],
    queryFn: () => pedir("/perfil", perfilSchema),
  });

  const { data: bloqueados } = useQuery({
    queryKey: ["bloqueados"],
    queryFn: () => pedir("/moderacion/bloqueos", bloqueadosSchema),
  });

  // Se consulta al abrir la pantalla, no al confirmar: descubrir que hay una reserva activa DESPUÉS
  // de teclear "ELIMINAR" es una mala pantalla, y el revisor la vive igual que un usuario.
  const { data: estado } = useQuery({
    queryKey: ["estado-cuenta"],
    queryFn: () => pedir("/cuenta", estadoCuentaSchema),
  });

  const desbloquear = useMutation({
    mutationFn: (usuarioId: string) =>
      pedir("/moderacion/bloqueos", bloqueoSchema, {
        metodo: "DELETE",
        cuerpo: { usuarioId },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bloqueados"] });
      qc.invalidateQueries({ queryKey: ["vehiculos"] });
    },
  });

  const eliminar = useMutation({
    mutationFn: () =>
      pedir("/cuenta", cuentaEliminadaSchema, { metodo: "DELETE" }),
    onSuccess: async () => {
      // La cuenta ya no existe en Supabase Auth, así que el refresh token guardado en el Keychain
      // no sirve. Cerrar sesión lo limpia y el guardián de rutas manda al login.
      await cerrarSesion();
    },
    onError: (e) => Alert.alert("No pudimos eliminar tu cuenta", e.message),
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
            Puedes seguir consultando tu información y eliminar tu cuenta. Si
            crees que es un error, escríbenos.
          </Text>
        </View>
      )}

      <Text style={s.seccion}>
        Personas bloqueadas ({bloqueados?.bloqueados.length ?? 0})
      </Text>
      {bloqueados?.bloqueados.length === 0 ? (
        <Text style={s.nota}>
          No has bloqueado a nadie. Puedes bloquear a alguien desde una
          conversación.
        </Text>
      ) : (
        bloqueados?.bloqueados.map((b) => (
          <View key={b.id} style={s.fila}>
            <Text style={s.filaTexto}>{b.fullName}</Text>
            <Pressable onPress={() => desbloquear.mutate(b.id)} hitSlop={8}>
              <Text style={s.accion}>Desbloquear</Text>
            </Pressable>
          </View>
        ))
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

      <Text style={s.seccion}>Eliminar mi cuenta</Text>
      {estado && !estado.puedeEliminar ? (
        <Text style={s.nota}>
          Tienes {estado.impedimento?.count}{" "}
          {estado.impedimento?.count === 1
            ? "reserva activa"
            : "reservas activas"}
          . Para eliminar tu cuenta, cancélalas o espera a que terminen — así
          nadie se queda sin poder coordinar una entrega.
        </Text>
      ) : !confirmando ? (
        <Pressable
          style={s.botonDestructivo}
          onPress={() => setConfirmando(true)}
        >
          <Text style={s.textoDestructivo}>Eliminar mi cuenta</Text>
        </Pressable>
      ) : (
        <View style={s.confirmacion}>
          <Text style={s.nota}>
            Esto no se puede deshacer. Se eliminan tu perfil, tus documentos de
            identidad y las fotos de tus vehículos, y tus publicaciones dejan de
            estar disponibles. Se conservan los registros de pagos ya
            realizados, sin tus datos personales asociados.
          </Text>
          <TextInput
            style={s.campo}
            placeholder={`Escribe ${PALABRA} para confirmar`}
            placeholderTextColor={paleta.textoApagado}
            value={confirmacion}
            onChangeText={setConfirmacion}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Pressable
            style={[
              s.botonDestructivo,
              confirmacion !== PALABRA && s.botonInactivo,
            ]}
            disabled={confirmacion !== PALABRA || eliminar.isPending}
            onPress={() => eliminar.mutate()}
          >
            {eliminar.isPending ? (
              <ActivityIndicator color={paleta.destructivo} />
            ) : (
              <Text style={s.textoDestructivo}>Eliminar definitivamente</Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => {
              setConfirmando(false);
              setConfirmacion("");
            }}
          >
            <Text style={s.cancelar}>Cancelar</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: paleta.fondo },
    contenido: { padding: espaciado.lg, gap: espaciado.md, paddingBottom: 48 },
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
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    filaTexto: { fontSize: tipografia.base, color: paleta.texto },
    filaDetalle: { fontSize: tipografia.xs, color: paleta.textoApagado },
    accion: { color: paleta.primario, fontSize: tipografia.sm },
    botonSecundario: {
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
      marginTop: espaciado.lg,
    },
    textoSecundario: { color: paleta.texto, fontSize: tipografia.base },
    botonDestructivo: {
      borderWidth: 1,
      borderColor: paleta.destructivo,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
    },
    botonInactivo: { opacity: 0.4 },
    textoDestructivo: {
      color: paleta.destructivo,
      fontSize: tipografia.base,
      fontWeight: "600",
    },
    confirmacion: { gap: espaciado.md },
    campo: {
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      paddingHorizontal: espaciado.lg,
      paddingVertical: espaciado.md,
      color: paleta.texto,
    },
    cancelar: {
      color: paleta.textoApagado,
      textAlign: "center",
      fontSize: tipografia.sm,
    },
  });
}
