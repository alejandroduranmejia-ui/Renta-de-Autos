import type { z } from "zod";
import { env } from "@/lib/env";
import { supabase } from "@/lib/supabase";

// Cliente de `/api/v1`. Todo lo que la app pide al servidor pasa por aquí.

/** Error con la forma que devuelve el servidor. La UI ramifica por `codigo`, no por el texto. */
export class ApiError extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly requestId?: string,
  ) {
    super(mensaje);
    this.name = "ApiError";
  }

  /** El token no vale: hay que rehacer la sesión, no reintentar. */
  get esNoAutenticado() {
    return this.estado === 401;
  }

  /** La cuenta está suspendida por moderación. La UI lo explica en vez de mostrar un error genérico. */
  get esSuspendido() {
    return this.codigo === "cuenta_suspendida";
  }
}

type Opciones = {
  metodo?: "GET" | "POST" | "PATCH" | "DELETE";
  cuerpo?: unknown;
  /** Petición pública: no adjunta token aunque haya sesión. */
  publica?: boolean;
  /** `FormData` para las subidas con cámara. Excluyente con `cuerpo`. */
  archivo?: FormData;
};

async function encabezados(opciones: Opciones): Promise<HeadersInit> {
  const base: Record<string, string> = { Accept: "application/json" };

  // `Content-Type` NO se pone para FormData: el runtime tiene que generarlo él con el `boundary`
  // multipart. Ponerlo a mano rompe la subida de forma silenciosa — el servidor recibe un cuerpo
  // que no puede separar en partes.
  if (opciones.cuerpo !== undefined) {
    base["Content-Type"] = "application/json";
  }

  if (!opciones.publica) {
    // `getSession()` refresca el token si está por vencer, así que se pide en CADA petición en vez
    // de guardarlo. Guardarlo dejaría a la app mandando un token vencido tras un rato en segundo
    // plano.
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      base.Authorization = `Bearer ${data.session.access_token}`;
    }
  }

  return base;
}

/**
 * Hace la petición y valida la respuesta contra su esquema.
 *
 * El parse no es ceremonia: esta app y el servidor son proyectos separados sin tipos compartidos,
 * así que ésta es la única barrera que detecta un cambio de contrato — y lo detecta en el borde,
 * con un mensaje que nombra el campo, en vez de tres pantallas más adentro.
 */
export async function pedir<T extends z.ZodType>(
  ruta: string,
  esquema: T,
  opciones: Opciones = {},
): Promise<z.infer<T>> {
  const respuesta = await fetch(`${env.EXPO_PUBLIC_API_URL}/api/v1${ruta}`, {
    method: opciones.metodo ?? "GET",
    headers: await encabezados(opciones),
    body:
      opciones.archivo ??
      (opciones.cuerpo !== undefined
        ? JSON.stringify(opciones.cuerpo)
        : undefined),
  });

  const texto = await respuesta.text();
  let datos: unknown;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    // El servidor devolvió algo que no es JSON. Pasa con un proxy caído o una URL mal configurada
    // que responde HTML; sin este caso el error sería un `SyntaxError` sin contexto.
    throw new ApiError(
      respuesta.status,
      "respuesta_invalida",
      "El servidor respondió algo que no pudimos interpretar.",
    );
  }

  if (!respuesta.ok) {
    const cuerpo = datos as {
      error?: string;
      message?: string;
      request_id?: string;
    };
    throw new ApiError(
      respuesta.status,
      cuerpo?.error ?? "error",
      // Los mensajes del servidor están redactados para que el usuario los lea
      // ("Tu mensaje contiene lenguaje que no permitimos"), así que se muestran tal cual.
      cuerpo?.message ?? "Algo salió mal. Inténtalo de nuevo.",
      cuerpo?.request_id,
    );
  }

  const parseado = esquema.safeParse(datos);
  if (!parseado.success) {
    const campos = parseado.error.issues
      .map((i) => i.path.join("."))
      .join(", ");
    throw new ApiError(
      respuesta.status,
      "contrato_roto",
      `La respuesta del servidor no tiene la forma esperada (${campos}).`,
    );
  }

  return parseado.data;
}
