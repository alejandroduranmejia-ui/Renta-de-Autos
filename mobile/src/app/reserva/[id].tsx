import { initStripe, useStripe } from "@stripe/stripe-react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { BotonReportar } from "@/components/reportar";
import { pedir } from "@/lib/api";
import { etiquetaEstado, formatearPrecio, formatearRango } from "@/lib/format";
import {
  bloqueoSchema,
  hiloReservaSchema,
  mensajeCreadoSchema,
  pagoSchema,
} from "@/lib/schemas";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/session/session-provider";
import { colores, espaciado, type Paleta, radio, tipografia } from "@/theme";

// Detalle de la reserva: pago, chat en vivo, y los controles de moderación.
//
// Es la pantalla donde conviven las tres cosas que la App Store mira con más atención en un
// marketplace: un pago que NO pasa por compras dentro de la app (guideline 3.1.5(a), porque rentar
// un carro es un servicio del mundo real), un chat entre desconocidos con reportar y bloquear
// (guideline 1.2), y funcionalidad nativa de verdad (guideline 4.2).

export default function DetalleReserva() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);
  const qc = useQueryClient();
  const { sesion } = useSession();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [texto, setTexto] = useState("");
  const [errorChat, setErrorChat] = useState<string | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["reserva", id],
    queryFn: () => pedir(`/reservas/${id}`, hiloReservaSchema),
  });

  // Chat en vivo por el MISMO canal de Supabase Realtime que usa la web. La política RLS de la
  // migración 0003 decide qué INSERTs llegan a este cliente; el filtro de aquí solo evita procesar
  // eventos de otras reservas.
  useEffect(() => {
    if (!id || data?.blocked) return;

    const canal = supabase
      .channel(`messages:booking:${id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_id=eq.${id}`,
        },
        // Se refresca la consulta en vez de insertar el payload en el estado: así el mensaje pasa
        // por el mismo parseo Zod que el resto y respeta el `hidden` que aplica moderación.
        () => qc.invalidateQueries({ queryKey: ["reserva", id] }),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [id, data?.blocked, qc]);

  const enviar = useMutation({
    mutationFn: (cuerpo: string) =>
      pedir(`/reservas/${id}/mensajes`, mensajeCreadoSchema, {
        metodo: "POST",
        cuerpo: { texto: cuerpo },
      }),
    onSuccess: () => {
      setTexto("");
      setErrorChat(null);
      qc.invalidateQueries({ queryKey: ["reserva", id] });
    },
    // El filtro de contenido y el límite de tasa llegan aquí. Sin mostrarlo, un mensaje rechazado se
    // vería como si la app estuviera rota: el campo lleno y nada pasando.
    onError: (e) => setErrorChat(e.message),
  });

  const bloquear = useMutation({
    mutationFn: () =>
      pedir("/moderacion/bloqueos", bloqueoSchema, {
        metodo: "POST",
        cuerpo: { usuarioId: data?.counterpart.id },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reserva", id] }),
  });

  const pagar = useMutation({
    mutationFn: async () => {
      const pago = await pedir(`/reservas/${id}/pago`, pagoSchema, {
        metodo: "POST",
      });

      // La clave publicable llega del servidor con el `clientSecret`, no del bundle: así apuntar la
      // app a otro entorno no puede dejarla usando la clave del entorno anterior. Por eso se
      // inicializa aquí y no con un `<StripeProvider>` al arrancar.
      await initStripe({ publishableKey: pago.publishableKey });

      const { error: errorInit } = await initPaymentSheet({
        merchantDisplayName: "Renta de Vehículos",
        paymentIntentClientSecret: pago.clientSecret,
      });
      if (errorInit) throw new Error(errorInit.message);

      const { error: errorHoja } = await presentPaymentSheet();
      // Cancelar la hoja no es un fallo que reportar: el usuario sabe que canceló.
      if (errorHoja && errorHoja.code !== "Canceled") {
        throw new Error(errorHoja.message);
      }
      return errorHoja ? "cancelado" : "pagado";
    },
    onSuccess: (resultado) => {
      if (resultado === "cancelado") return;
      // La reserva NO se marca confirmada aquí. Que la hoja diga "listo" no prueba que el dinero
      // esté retenido: eso lo decide el webhook `payment_intent.amount_capturable_updated` contra
      // la API de Stripe. Se refresca y el estado real llega del servidor.
      Alert.alert(
        "Pago recibido",
        "Estamos confirmando tu reserva. Puede tardar unos segundos.",
      );
      qc.invalidateQueries({ queryKey: ["reserva", id] });
      qc.invalidateQueries({ queryKey: ["reservas"] });
    },
    onError: (e) => Alert.alert("No se pudo completar el pago", e.message),
  });

  if (isPending) {
    return (
      <View style={s.centrado}>
        <ActivityIndicator color={paleta.primario} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={s.centrado}>
        <Text style={s.error}>{error.message}</Text>
      </View>
    );
  }

  const miId = sesion?.user.id;
  const total = data.booking.priceCents + data.booking.depositHoldCents;

  return (
    <>
      <Stack.Screen
        options={{ title: `${data.vehicle.make} ${data.vehicle.model}` }}
      />
      <KeyboardAvoidingView
        style={s.pantalla}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={96}
      >
        <FlatList
          style={s.lista}
          contentContainerStyle={s.contenido}
          data={data.messages}
          keyExtractor={(m) => m.id}
          ListHeaderComponent={
            <View style={s.cabecera}>
              <View style={s.tarjeta}>
                <View style={s.filaEntre}>
                  <Text style={s.estado}>
                    {etiquetaEstado(data.booking.status)}
                  </Text>
                  <Text style={s.total}>
                    {formatearPrecio(total, data.booking.currency)}
                  </Text>
                </View>
                <Text style={s.detalle}>
                  {formatearRango(data.booking.startsAt, data.booking.endsAt)}
                </Text>
                {data.booking.depositHoldCents > 0 && (
                  <Text style={s.nota}>
                    Incluye{" "}
                    {formatearPrecio(
                      data.booking.depositHoldCents,
                      data.booking.currency,
                    )}{" "}
                    de depósito, que se retiene y no se cobra.
                  </Text>
                )}

                {data.booking.status === "held" && (
                  <Pressable
                    style={s.botonPrimario}
                    disabled={pagar.isPending}
                    onPress={() => pagar.mutate()}
                  >
                    {pagar.isPending ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={s.textoPrimario}>Pagar y confirmar</Text>
                    )}
                  </Pressable>
                )}
              </View>

              <View style={s.filaEntre}>
                <Text style={s.contraparte}>{data.counterpart.fullName}</Text>
                <View style={s.acciones}>
                  <BotonReportar
                    tipo="user"
                    id={data.counterpart.id}
                    paleta={paleta}
                  />
                  {!data.blocked && (
                    <Pressable
                      hitSlop={8}
                      onPress={() =>
                        Alert.alert(
                          `¿Bloquear a ${data.counterpart.fullName}?`,
                          "Dejarán de verse las publicaciones el uno al otro y no podrán escribirse.",
                          [
                            { text: "Cancelar", style: "cancel" },
                            {
                              text: "Bloquear",
                              style: "destructive",
                              onPress: () => bloquear.mutate(),
                            },
                          ],
                        )
                      }
                    >
                      <Text style={s.bloquear}>Bloquear</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const mio = item.senderId === miId;
            return (
              <View style={[s.burbuja, mio ? s.mia : s.suya]}>
                {item.hidden ? (
                  <Text style={s.retirado}>
                    Mensaje retirado por moderación.
                  </Text>
                ) : (
                  <Text style={mio ? s.textoMio : s.textoSuyo}>
                    {item.body}
                  </Text>
                )}
                {/* Reportar solo sobre lo que escribió el otro, y solo si sigue visible. */}
                {!item.hidden && !mio && (
                  <BotonReportar
                    tipo="message"
                    id={item.id}
                    paleta={paleta}
                    etiqueta="Reportar"
                  />
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={s.vacio}>
              Escribe para coordinar la entrega del vehículo.
            </Text>
          }
        />

        {data.blocked ? (
          <Text style={s.cerrado}>
            Esta conversación está cerrada por un bloqueo. Puedes desbloquear
            desde Cuenta.
          </Text>
        ) : (
          <View style={s.barra}>
            {errorChat && (
              <Text style={s.error} accessibilityRole="alert">
                {errorChat}
              </Text>
            )}
            <View style={s.filaChat}>
              <TextInput
                style={s.campo}
                placeholder="Escribe un mensaje"
                placeholderTextColor={paleta.textoApagado}
                value={texto}
                onChangeText={setTexto}
                maxLength={2000}
                multiline
              />
              <Pressable
                style={s.enviar}
                disabled={!texto.trim() || enviar.isPending}
                onPress={() => enviar.mutate(texto.trim())}
              >
                <Text style={s.textoEnviar}>Enviar</Text>
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: paleta.fondo },
    lista: { flex: 1 },
    contenido: { padding: espaciado.lg, gap: espaciado.sm },
    centrado: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: paleta.fondo,
      padding: espaciado.xl,
    },
    cabecera: { gap: espaciado.md, marginBottom: espaciado.md },
    tarjeta: {
      backgroundColor: paleta.superficie,
      borderRadius: radio.tarjeta,
      borderWidth: 1,
      borderColor: paleta.borde,
      padding: espaciado.lg,
      gap: espaciado.xs,
    },
    filaEntre: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    estado: { fontSize: tipografia.sm, color: paleta.textoApagado },
    total: {
      fontSize: tipografia.lg,
      fontWeight: "600",
      color: paleta.texto,
    },
    detalle: { fontSize: tipografia.sm, color: paleta.textoApagado },
    nota: {
      fontSize: tipografia.xs,
      color: paleta.textoApagado,
      lineHeight: 18,
    },
    contraparte: {
      fontSize: tipografia.base,
      fontWeight: "600",
      color: paleta.texto,
    },
    acciones: { flexDirection: "row", gap: espaciado.lg },
    bloquear: { color: paleta.textoApagado, fontSize: tipografia.sm },
    burbuja: {
      maxWidth: "85%",
      borderRadius: radio.tarjeta,
      paddingHorizontal: espaciado.lg,
      paddingVertical: espaciado.md,
      gap: espaciado.xs,
    },
    mia: { alignSelf: "flex-end", backgroundColor: paleta.primario },
    suya: {
      alignSelf: "flex-start",
      backgroundColor: paleta.superficie,
      borderWidth: 1,
      borderColor: paleta.borde,
    },
    textoMio: { color: "#ffffff", fontSize: tipografia.base },
    textoSuyo: { color: paleta.texto, fontSize: tipografia.base },
    retirado: {
      color: paleta.textoApagado,
      fontStyle: "italic",
      fontSize: tipografia.sm,
    },
    vacio: {
      color: paleta.textoApagado,
      textAlign: "center",
      marginTop: espaciado.xl,
    },
    barra: {
      borderTopWidth: 1,
      borderTopColor: paleta.borde,
      padding: espaciado.md,
      gap: espaciado.sm,
    },
    filaChat: {
      flexDirection: "row",
      gap: espaciado.sm,
      alignItems: "flex-end",
    },
    campo: {
      flex: 1,
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      paddingHorizontal: espaciado.lg,
      paddingVertical: espaciado.md,
      color: paleta.texto,
      maxHeight: 120,
    },
    enviar: {
      backgroundColor: paleta.primario,
      borderRadius: radio.control,
      paddingHorizontal: espaciado.lg,
      paddingVertical: espaciado.md,
    },
    textoEnviar: { color: "#ffffff", fontWeight: "600" },
    cerrado: {
      padding: espaciado.lg,
      color: paleta.textoApagado,
      fontSize: tipografia.sm,
      textAlign: "center",
      borderTopWidth: 1,
      borderTopColor: paleta.borde,
    },
    error: { color: paleta.destructivo, fontSize: tipografia.sm },
    botonPrimario: {
      backgroundColor: paleta.primario,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
      marginTop: espaciado.sm,
    },
    textoPrimario: {
      color: "#ffffff",
      fontSize: tipografia.base,
      fontWeight: "600",
    },
  });
}
