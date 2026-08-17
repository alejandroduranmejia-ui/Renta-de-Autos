import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { espaciado, type Paleta, radio, tipografia } from "@/theme";

// Calendario de un mes para elegir el rango de la reserva.
//
// Escrito a mano en vez de traer `react-native-calendars`: lo único que hace falta es pintar días
// deshabilitados y un rango, y una librería de calendario trae su propio sistema de temas que
// habría que domar para que respetara los tokens de `theme.ts`. Son ~100 líneas contra una
// dependencia más y su árbol de peers — y en este proyecto acabo de pelearme con uno de esos.
//
// Las fechas se manejan en HORA LOCAL y como `YYYY-MM-DD`, no como `Date` en UTC. Un `Date` a
// medianoche UTC se muestra como el día anterior en Colombia (UTC-5), así que el usuario tocaría el
// 15 y reservaría el 14. Ese bug ya mordió a la web (ver la nota del cron en CLAUDE.md).

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];

export type RangoFechas = { desde: string | null; hasta: string | null };

function aClave(anio: number, mes: number, dia: number): string {
  return `${anio}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function hoyClave(): string {
  const h = new Date();
  return aClave(h.getFullYear(), h.getMonth(), h.getDate());
}

export function Calendario({
  paleta,
  noDisponibles,
  rango,
  onCambio,
}: {
  paleta: Paleta;
  /** Claves `YYYY-MM-DD` que el servidor marcó como ocupadas. */
  noDisponibles: Set<string>;
  rango: RangoFechas;
  onCambio: (rango: RangoFechas) => void;
}) {
  const s = estilos(paleta);
  const [mesVisible, setMesVisible] = useState(() => {
    const h = new Date();
    return { anio: h.getFullYear(), mes: h.getMonth() };
  });

  const hoy = hoyClave();

  const celdas = useMemo(() => {
    const { anio, mes } = mesVisible;
    const primero = new Date(anio, mes, 1);
    // `getDay()` devuelve 0 para domingo; aquí la semana empieza en lunes, como en Colombia.
    const desplazamiento = (primero.getDay() + 6) % 7;
    const diasDelMes = new Date(anio, mes + 1, 0).getDate();

    const lista: (string | null)[] = Array(desplazamiento).fill(null);
    for (let d = 1; d <= diasDelMes; d++) lista.push(aClave(anio, mes, d));
    return lista;
  }, [mesVisible]);

  function tocar(clave: string) {
    // Primer toque, o reinicio tras un rango completo: empieza de nuevo.
    if (!rango.desde || rango.hasta) {
      onCambio({ desde: clave, hasta: null });
      return;
    }
    // Segundo toque antes del primero: se trata como un nuevo inicio en vez de invertir el rango en
    // silencio, que es lo que el usuario suele querer al corregirse.
    if (clave <= rango.desde) {
      onCambio({ desde: clave, hasta: null });
      return;
    }
    // Un rango que atraviesa un día ocupado no es reservable; se avisa reiniciando la selección.
    for (const ocupado of noDisponibles) {
      if (ocupado > rango.desde && ocupado < clave) {
        onCambio({ desde: clave, hasta: null });
        return;
      }
    }
    onCambio({ desde: rango.desde, hasta: clave });
  }

  const nombreMes = new Intl.DateTimeFormat("es-CO", {
    month: "long",
    year: "numeric",
  }).format(new Date(mesVisible.anio, mesVisible.mes, 1));

  return (
    <View style={s.contenedor}>
      <View style={s.cabecera}>
        <Pressable
          onPress={() =>
            setMesVisible((m) =>
              m.mes === 0
                ? { anio: m.anio - 1, mes: 11 }
                : { anio: m.anio, mes: m.mes - 1 },
            )
          }
          accessibilityLabel="Mes anterior"
          hitSlop={12}
        >
          <Text style={s.flecha}>‹</Text>
        </Pressable>
        <Text style={s.mes}>{nombreMes}</Text>
        <Pressable
          onPress={() =>
            setMesVisible((m) =>
              m.mes === 11
                ? { anio: m.anio + 1, mes: 0 }
                : { anio: m.anio, mes: m.mes + 1 },
            )
          }
          accessibilityLabel="Mes siguiente"
          hitSlop={12}
        >
          <Text style={s.flecha}>›</Text>
        </Pressable>
      </View>

      <View style={s.semana}>
        {DIAS.map((d, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lista fija de 7 elementos que nunca se reordena, y la etiqueta sola no distingue ("M" sale dos veces, martes y miércoles), así que el índice es lo único que da una clave única.
          <Text key={`${d}-${i}`} style={s.diaSemana}>
            {d}
          </Text>
        ))}
      </View>

      <View style={s.rejilla}>
        {celdas.map((clave, i) => {
          if (!clave)
            // biome-ignore lint/suspicious/noArrayIndexKey: huecos que preceden al día 1 del mes. No tienen identidad propia y su número es fijo para un mes dado, así que no hay nada por lo que indexarlos salvo su posición.
            return <View key={`vacio-${i}`} style={s.celda} />;

          const pasado = clave < hoy;
          const ocupado = noDisponibles.has(clave);
          const deshabilitado = pasado || ocupado;
          const esInicio = clave === rango.desde;
          const esFin = clave === rango.hasta;
          const enRango =
            rango.desde && rango.hasta
              ? clave > rango.desde && clave < rango.hasta
              : false;

          return (
            <Pressable
              key={clave}
              style={[
                s.celda,
                enRango && s.celdaEnRango,
                (esInicio || esFin) && s.celdaExtremo,
              ]}
              disabled={deshabilitado}
              onPress={() => tocar(clave)}
              accessibilityLabel={clave}
              accessibilityState={{ disabled: deshabilitado }}
            >
              <Text
                style={[
                  s.numero,
                  deshabilitado && s.numeroDeshabilitado,
                  (esInicio || esFin) && s.numeroExtremo,
                ]}
              >
                {Number(clave.slice(-2))}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    contenedor: { gap: espaciado.sm },
    cabecera: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: espaciado.sm,
    },
    flecha: {
      fontSize: tipografia.xl,
      color: paleta.primario,
      paddingHorizontal: espaciado.md,
    },
    mes: {
      fontSize: tipografia.base,
      fontWeight: "600",
      color: paleta.texto,
      textTransform: "capitalize",
    },
    semana: { flexDirection: "row" },
    diaSemana: {
      flex: 1,
      textAlign: "center",
      fontSize: tipografia.xs,
      color: paleta.textoApagado,
    },
    rejilla: { flexDirection: "row", flexWrap: "wrap" },
    celda: {
      width: `${100 / 7}%`,
      aspectRatio: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    celdaEnRango: { backgroundColor: paleta.apagado },
    celdaExtremo: {
      backgroundColor: paleta.primario,
      borderRadius: radio.redondo,
    },
    numero: { fontSize: tipografia.sm, color: paleta.texto },
    // Tachado además de atenuado: el contraste por sí solo no basta para distinguir "ocupado" de
    // "poco importante", y menos con luz de día en la calle.
    numeroDeshabilitado: {
      color: paleta.textoApagado,
      textDecorationLine: "line-through",
    },
    numeroExtremo: { color: "#ffffff", fontWeight: "600" },
  });
}
