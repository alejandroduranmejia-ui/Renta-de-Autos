import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { pedir } from "@/lib/api";
import { type MotivoReporte, reporteCreadoSchema } from "@/lib/schemas";
import { type Paleta, espaciado, radio, tipografia } from "@/theme";

// Reportar contenido — pieza 2 de las cinco que la guideline 1.2 de la App Store exige.
//
// El revisor comprueba que exista y que se alcance **desde el propio contenido**, no enterrado en
// ajustes. Por eso este componente se usa en las tres superficies con contenido de usuario: ficha
// de vehículo, burbuja de chat y perfil del anfitrión.

const MOTIVOS: { valor: MotivoReporte; etiqueta: string }[] = [
  { valor: "spam", etiqueta: "Spam o publicidad" },
  { valor: "fraude", etiqueta: "Fraude o estafa" },
  { valor: "contenido_sexual", etiqueta: "Contenido sexual" },
  { valor: "acoso", etiqueta: "Acoso o insultos" },
  { valor: "violencia", etiqueta: "Amenazas o violencia" },
  { valor: "datos_personales", etiqueta: "Datos personales de terceros" },
  { valor: "otro", etiqueta: "Otro" },
];

export function BotonReportar({
  tipo,
  id,
  paleta,
  etiqueta = "Reportar",
}: {
  tipo: "vehicle" | "message" | "user";
  id: string;
  paleta: Paleta;
  etiqueta?: string;
}) {
  const s = estilos(paleta);
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState<MotivoReporte | null>(null);
  const [nota, setNota] = useState("");

  const enviar = useMutation({
    mutationFn: () =>
      pedir("/moderacion/reportes", reporteCreadoSchema, {
        metodo: "POST",
        cuerpo: { tipo, id, motivo, nota: nota.trim() || undefined },
      }),
  });

  function cerrar() {
    setAbierto(false);
    // Se reinicia al cerrar: dejar el "gracias" pegado haría creer, la próxima vez que se abra, que
    // el reporte nuevo ya se envió.
    setMotivo(null);
    setNota("");
    enviar.reset();
  }

  return (
    <>
      <Pressable onPress={() => setAbierto(true)} hitSlop={8}>
        <Text style={s.disparador}>{etiqueta}</Text>
      </Pressable>

      <Modal
        visible={abierto}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={cerrar}
      >
        <View style={s.hoja}>
          {enviar.isSuccess ? (
            <View style={s.gracias}>
              <Text style={s.titulo}>Reporte enviado</Text>
              <Text style={s.parrafo}>
                Lo revisamos en menos de 24 horas. Si quieres dejar de ver a esta
                persona ahora mismo, puedes bloquearla.
              </Text>
              <Pressable style={s.botonPrimario} onPress={cerrar}>
                <Text style={s.textoPrimario}>Listo</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={s.cabecera}>
                <Text style={s.titulo}>Reportar contenido</Text>
                <Pressable onPress={cerrar} hitSlop={12}>
                  <Text style={s.cerrar}>Cancelar</Text>
                </Pressable>
              </View>

              <Text style={s.parrafo}>¿Qué está pasando?</Text>
              <View style={s.motivos}>
                {MOTIVOS.map((m) => (
                  <Pressable
                    key={m.valor}
                    style={[
                      s.motivo,
                      motivo === m.valor && s.motivoElegido,
                    ]}
                    onPress={() => setMotivo(m.valor)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: motivo === m.valor }}
                  >
                    <Text
                      style={[
                        s.motivoTexto,
                        motivo === m.valor && s.motivoTextoElegido,
                      ]}
                    >
                      {m.etiqueta}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                style={s.nota}
                placeholder="Cuéntanos qué pasó (opcional)"
                placeholderTextColor={paleta.textoApagado}
                value={nota}
                onChangeText={setNota}
                multiline
                maxLength={1000}
              />

              {enviar.isError && (
                <Text style={s.error} accessibilityRole="alert">
                  {enviar.error.message}
                </Text>
              )}

              <Pressable
                style={[s.botonPrimario, !motivo && s.botonInactivo]}
                disabled={!motivo || enviar.isPending}
                onPress={() => enviar.mutate()}
              >
                {enviar.isPending ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={s.textoPrimario}>Enviar reporte</Text>
                )}
              </Pressable>
            </>
          )}
        </View>
      </Modal>
    </>
  );
}

function estilos(paleta: Paleta) {
  return StyleSheet.create({
    disparador: { color: paleta.textoApagado, fontSize: tipografia.sm },
    hoja: {
      flex: 1,
      backgroundColor: paleta.fondo,
      padding: espaciado.xl,
      gap: espaciado.md,
    },
    cabecera: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    titulo: {
      fontSize: tipografia.xl,
      fontWeight: "700",
      color: paleta.texto,
    },
    cerrar: { color: paleta.primario, fontSize: tipografia.base },
    parrafo: {
      fontSize: tipografia.sm,
      color: paleta.textoApagado,
      lineHeight: 20,
    },
    motivos: { gap: espaciado.sm },
    motivo: {
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      paddingVertical: espaciado.md,
      paddingHorizontal: espaciado.lg,
    },
    motivoElegido: {
      borderColor: paleta.primario,
      backgroundColor: paleta.apagado,
    },
    motivoTexto: { color: paleta.texto, fontSize: tipografia.base },
    motivoTextoElegido: { color: paleta.primario, fontWeight: "600" },
    nota: {
      borderWidth: 1,
      borderColor: paleta.borde,
      borderRadius: radio.control,
      padding: espaciado.lg,
      minHeight: 88,
      color: paleta.texto,
      textAlignVertical: "top",
    },
    error: { color: paleta.destructivo, fontSize: tipografia.sm },
    botonPrimario: {
      backgroundColor: paleta.primario,
      borderRadius: radio.control,
      paddingVertical: espaciado.lg,
      alignItems: "center",
      marginTop: "auto",
    },
    botonInactivo: { opacity: 0.4 },
    textoPrimario: {
      color: "#ffffff",
      fontSize: tipografia.base,
      fontWeight: "600",
    },
    gracias: { flex: 1, gap: espaciado.md },
  });
}
