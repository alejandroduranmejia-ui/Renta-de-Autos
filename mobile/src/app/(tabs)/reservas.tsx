import { useQuery } from "@tanstack/react-query";
import { Link } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { pedir } from "@/lib/api";
import { etiquetaEstado, formatearPrecio, formatearRango } from "@/lib/format";
import { misReservasSchema } from "@/lib/schemas";
import { colores, espaciado, type Paleta, radio, tipografia } from "@/theme";

// Las reservas del usuario como arrendatario.
//
// El detalle de cada una —con el chat, el pago y los botones de reportar y bloquear— llega en la
// siguiente tanda. Esta pantalla es el punto de entrada.

export default function MisReservas() {
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);

  const { data, isPending, error, refetch, isRefetching } = useQuery({
    queryKey: ["reservas"],
    queryFn: () => pedir("/reservas", misReservasSchema),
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

  return (
    <FlatList
      style={s.lista}
      contentContainerStyle={s.contenido}
      data={data.reservas}
      keyExtractor={(r) => r.id}
      onRefresh={refetch}
      refreshing={isRefetching}
      ListEmptyComponent={
        <Text style={s.vacio}>
          Todavía no tienes reservas. Busca un carro en Explorar.
        </Text>
      }
      renderItem={({ item }) => (
        <Link href={`/reserva/${item.id}`} asChild>
          <Pressable style={s.tarjeta}>
            <View style={s.encabezado}>
              <Text style={s.nombre}>{item.vehicleName}</Text>
              <Text style={s.estado}>{etiquetaEstado(item.status)}</Text>
            </View>
            <Text style={s.fechas}>
              {formatearRango(item.startsAt, item.endsAt)}
            </Text>
            <Text style={s.precio}>
              {formatearPrecio(
                item.priceCents + item.depositHoldCents,
                item.currency,
              )}
            </Text>
            {/* El depósito se RETIENE, no se cobra. Decirlo aquí, y no solo en los términos, evita la
              llamada a soporte de quien ve un cargo mayor al precio de la renta. */}
            {item.depositHoldCents > 0 && (
              <Text style={s.nota}>
                Incluye {formatearPrecio(item.depositHoldCents, item.currency)}{" "}
                de depósito retenido, no cobrado.
              </Text>
            )}
          </Pressable>
        </Link>
      )}
    />
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    lista: { flex: 1, backgroundColor: paleta.fondo },
    contenido: { padding: espaciado.lg, gap: espaciado.md },
    centrado: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: paleta.fondo,
      padding: espaciado.xl,
    },
    error: { color: paleta.destructivo, textAlign: "center" },
    vacio: {
      color: paleta.textoApagado,
      textAlign: "center",
      marginTop: espaciado.xxl,
    },
    tarjeta: {
      backgroundColor: paleta.superficie,
      borderRadius: radio.tarjeta,
      borderWidth: 1,
      borderColor: paleta.borde,
      padding: espaciado.lg,
      gap: espaciado.xs,
    },
    encabezado: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    nombre: {
      fontSize: tipografia.base,
      fontWeight: "600",
      color: paleta.texto,
      flex: 1,
    },
    estado: { fontSize: tipografia.xs, color: paleta.textoApagado },
    fechas: { fontSize: tipografia.sm, color: paleta.textoApagado },
    precio: {
      fontSize: tipografia.base,
      fontWeight: "600",
      color: paleta.texto,
    },
    nota: { fontSize: tipografia.xs, color: paleta.textoApagado },
  });
}
