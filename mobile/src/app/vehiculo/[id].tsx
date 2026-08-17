import { useMutation, useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { Calendario, type RangoFechas } from "@/components/calendario";
import { BotonReportar } from "@/components/reportar";
import { pedir } from "@/lib/api";
import { formatearPrecio } from "@/lib/format";
import { reservaCreadaSchema, vehiculoDetalleSchema } from "@/lib/schemas";
import { colores, espaciado, type Paleta, radio, tipografia } from "@/theme";

// Ficha del vehículo y creación de la reserva.
//
// Reservar deja la reserva en `held` con un hold temporal; confirmarla exige pagar, y eso lo decide
// el webhook de Stripe, nunca esta pantalla. Por eso al crearla se navega al detalle, donde vive el
// pago.

export default function FichaVehiculo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);
  const router = useRouter();

  const [rango, setRango] = useState<RangoFechas>({ desde: null, hasta: null });

  const { data, isPending, error } = useQuery({
    queryKey: ["vehiculo", id],
    queryFn: () => pedir(`/vehiculos/${id}`, vehiculoDetalleSchema),
  });

  const noDisponibles = useMemo(
    () => new Set(data?.fechasNoDisponibles ?? []),
    [data],
  );

  const reservar = useMutation({
    mutationFn: () =>
      pedir("/reservas", reservaCreadaSchema, {
        metodo: "POST",
        cuerpo: {
          vehiculoId: id,
          // Se manda mediodía local y no medianoche: a medianoche, el desplazamiento a UTC mueve la
          // fecha al día anterior en Colombia (UTC-5) y el usuario reservaría un día antes del que
          // tocó.
          desde: `${rango.desde}T12:00:00Z`,
          hasta: `${rango.hasta}T12:00:00Z`,
        },
      }),
    onSuccess: (r) => router.replace(`/reserva/${r.reserva.id}`),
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

  const v = data.vehiculo;
  const dias =
    rango.desde && rango.hasta
      ? Math.round(
          (new Date(rango.hasta).getTime() - new Date(rango.desde).getTime()) /
            86_400_000,
        )
      : 0;

  return (
    <>
      <Stack.Screen options={{ title: `${v.make} ${v.model}` }} />
      <ScrollView style={s.pantalla} contentContainerStyle={s.contenido}>
        {v.photoUrls.length > 0 ? (
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
          >
            {v.photoUrls.map((url) => (
              <Image
                key={url}
                source={{ uri: url }}
                style={s.foto}
                contentFit="cover"
                cachePolicy="disk"
              />
            ))}
          </ScrollView>
        ) : (
          <View style={[s.foto, s.fotoAusente]} />
        )}

        <View style={s.bloque}>
          <Text style={s.titulo}>
            {v.make} {v.model} {v.year}
          </Text>
          <Text style={s.detalle}>
            {[v.zone, `${v.seats} puestos`, v.transmission, v.fuelType]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text style={s.precio}>
            {formatearPrecio(v.dailyPriceCents, v.currency)}
            <Text style={s.porDia}> / día</Text>
          </Text>
        </View>

        {v.description && (
          <View style={s.bloque}>
            <Text style={s.parrafo}>{v.description}</Text>
          </View>
        )}

        <View style={s.tarjeta}>
          <Text style={s.subtitulo}>Publicado por {v.host.fullName}</Text>
          <Text style={s.detalle}>
            {v.host.completedTrips === 1
              ? "1 renta completada"
              : `${v.host.completedTrips} rentas completadas`}
          </Text>
          {v.verification.identityApproved && (
            <Text style={s.verificado}>✓ Identidad verificada</Text>
          )}
          {v.verification.documentsApproved && (
            <Text style={s.verificado}>✓ SOAT y documentos al día</Text>
          )}

          {/* Reportar, desde el propio contenido (guideline 1.2). */}
          <View style={s.acciones}>
            <BotonReportar tipo="vehicle" id={v.id} paleta={paleta} />
            <BotonReportar
              tipo="user"
              id={v.host.id}
              paleta={paleta}
              etiqueta="Reportar al anfitrión"
            />
          </View>
        </View>

        <View style={s.tarjeta}>
          <Text style={s.subtitulo}>¿Qué días lo necesitas?</Text>
          <Calendario
            paleta={paleta}
            noDisponibles={noDisponibles}
            rango={rango}
            onCambio={setRango}
          />
        </View>

        {v.pickupNotes && (
          <View style={s.bloque}>
            <Text style={s.subtitulo}>Recogida</Text>
            <Text style={s.parrafo}>{v.pickupNotes}</Text>
          </View>
        )}

        {reservar.isError && (
          <Text style={s.error} accessibilityRole="alert">
            {reservar.error.message}
          </Text>
        )}

        <Pressable
          style={[s.botonPrimario, dias === 0 && s.botonInactivo]}
          disabled={dias === 0 || reservar.isPending}
          onPress={() => reservar.mutate()}
        >
          {reservar.isPending ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={s.textoPrimario}>
              {dias === 0
                ? "Elige las fechas"
                : `Reservar ${dias} ${dias === 1 ? "día" : "días"} · ${formatearPrecio(v.dailyPriceCents * dias, v.currency)}`}
            </Text>
          )}
        </Pressable>
        <Text style={s.nota}>
          Todavía no se cobra nada. Al confirmar verás el total con el depósito
          en garantía, que se retiene y no se cobra.
        </Text>
      </ScrollView>
    </>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    pantalla: { flex: 1, backgroundColor: paleta.fondo },
    contenido: { padding: espaciado.lg, gap: espaciado.lg, paddingBottom: 48 },
    centrado: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: paleta.fondo,
      padding: espaciado.xl,
    },
    foto: {
      width: 320,
      height: 200,
      borderRadius: radio.tarjeta,
      marginRight: espaciado.sm,
    },
    fotoAusente: { backgroundColor: paleta.apagado, width: "100%" },
    bloque: { gap: espaciado.xs },
    tarjeta: {
      backgroundColor: paleta.superficie,
      borderRadius: radio.tarjeta,
      borderWidth: 1,
      borderColor: paleta.borde,
      padding: espaciado.lg,
      gap: espaciado.sm,
    },
    titulo: { fontSize: tipografia.xl, fontWeight: "700", color: paleta.texto },
    subtitulo: {
      fontSize: tipografia.base,
      fontWeight: "600",
      color: paleta.texto,
    },
    detalle: { fontSize: tipografia.sm, color: paleta.textoApagado },
    parrafo: {
      fontSize: tipografia.sm,
      color: paleta.texto,
      lineHeight: 22,
    },
    precio: {
      fontSize: tipografia.lg,
      fontWeight: "600",
      color: paleta.texto,
    },
    porDia: {
      fontWeight: "400",
      color: paleta.textoApagado,
      fontSize: tipografia.sm,
    },
    verificado: { fontSize: tipografia.sm, color: paleta.exito },
    acciones: {
      flexDirection: "row",
      gap: espaciado.lg,
      borderTopWidth: 1,
      borderTopColor: paleta.borde,
      paddingTop: espaciado.md,
    },
    error: { color: paleta.destructivo, fontSize: tipografia.sm },
    botonPrimario: {
      backgroundColor: paleta.primario,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
    },
    botonInactivo: { opacity: 0.4 },
    textoPrimario: {
      color: "#ffffff",
      fontSize: tipografia.base,
      fontWeight: "600",
    },
    nota: {
      fontSize: tipografia.xs,
      color: paleta.textoApagado,
      textAlign: "center",
      lineHeight: 18,
    },
  });
}
