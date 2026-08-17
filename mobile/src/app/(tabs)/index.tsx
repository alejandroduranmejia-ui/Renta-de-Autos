import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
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
import { formatearPrecio } from "@/lib/format";
import { paginaVehiculosSchema, type VehiculoListado } from "@/lib/schemas";
import { colores, espaciado, type Paleta, radio, tipografia } from "@/theme";

// Descubrimiento. Es la primera pantalla y funciona sin cuenta desde el lado del servidor
// (guideline 5.1.1(v): no exigir registro para lo que no lo necesita), aunque en esta versión el
// guardián de sesión pide entrar antes. Con sesión, además, la API esconde las publicaciones de
// usuarios bloqueados (guideline 1.2) — la app no tiene que hacer nada para eso.

export default function Explorar() {
  const esquema = useColorScheme();
  const paleta = esquema === "dark" ? colores.oscuro : colores.claro;
  const s = estilos(paleta);

  const { data, isPending, error, refetch, isRefetching } = useQuery({
    queryKey: ["vehiculos"],
    queryFn: () => pedir("/vehiculos", paginaVehiculosSchema),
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
      data={data.items}
      keyExtractor={(v) => v.id}
      onRefresh={refetch}
      refreshing={isRefetching}
      ListEmptyComponent={
        <Text style={s.vacio}>
          Todavía no hay vehículos publicados en tu ciudad.
        </Text>
      }
      renderItem={({ item }) => <Tarjeta vehiculo={item} paleta={paleta} />}
    />
  );
}

function Tarjeta({
  vehiculo,
  paleta,
}: {
  vehiculo: VehiculoListado;
  paleta: Paleta;
}) {
  const s = estilos(paleta);

  return (
    <Link href={`/vehiculo/${vehiculo.id}`} asChild>
      <Pressable style={s.tarjeta}>
        {vehiculo.photoUrl ? (
          <Image
            source={{ uri: vehiculo.photoUrl }}
            style={s.foto}
            contentFit="cover"
            // Cachear en disco importa más en móvil que en web: sin esto, cada scroll por una red
            // celular vuelve a descargar las mismas fotos.
            cachePolicy="disk"
          />
        ) : (
          <View style={[s.foto, s.fotoAusente]} />
        )}

        <View style={s.cuerpo}>
          <Text style={s.nombre}>
            {vehiculo.make} {vehiculo.model} {vehiculo.year}
          </Text>
          <Text style={s.detalle}>
            {[vehiculo.zone, `${vehiculo.seats} puestos`, vehiculo.transmission]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text style={s.precio}>
            {formatearPrecio(vehiculo.dailyPriceCents, vehiculo.currency)}
            <Text style={s.porDia}> / día</Text>
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    lista: { flex: 1, backgroundColor: paleta.fondo },
    contenido: { padding: espaciado.lg, gap: espaciado.lg },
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
      overflow: "hidden",
    },
    foto: { width: "100%", height: 180 },
    fotoAusente: { backgroundColor: paleta.apagado },
    cuerpo: { padding: espaciado.lg, gap: espaciado.xs },
    nombre: {
      fontSize: tipografia.lg,
      fontWeight: "600",
      color: paleta.texto,
    },
    detalle: { fontSize: tipografia.sm, color: paleta.textoApagado },
    precio: {
      fontSize: tipografia.base,
      fontWeight: "600",
      color: paleta.texto,
      marginTop: espaciado.xs,
    },
    porDia: { fontWeight: "400", color: paleta.textoApagado },
  });
}
