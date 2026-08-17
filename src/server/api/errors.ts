import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { UploadValidationError } from "@/lib/upload-validation";
import { UploadTooLargeError } from "@/server/api/upload";
import { UnauthenticatedError } from "@/server/auth/bearer";
import { ConflictError } from "@/server/bookings/service";
import {
  AccountSuspendedError,
  ContentRejectedError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
} from "@/server/errors";
import { StripeNotConfiguredError } from "@/server/payments/payment-intent";

// Traducción de los errores de dominio a códigos HTTP. Un solo sitio, porque el mapeo tiene
// decisiones de seguridad dentro y repetirlo por handler garantiza que alguna ruta acabe
// devolviendo el código equivocado.
//
// La decisión que más importa: **`NotFoundError` es 404 incluso cuando el recurso existe pero es de
// otro usuario.** Es la regla de `.claude/rules/auth-authz.md` — un 403 confirmaría la existencia
// del recurso y convertiría la API en un oráculo para enumerar ids ajenos. Las capas de servicio ya
// lanzan `NotFoundError` en ese caso; aquí solo hay que no estropearlo.
//
// `ForbiddenError` sí es 403, pero se usa únicamente para cosas que no dependen de a quién
// pertenece el recurso: reportarse a uno mismo, bloquearse a uno mismo, no ser admin.

const ESTADOS: [new (...args: never[]) => Error, number][] = [
  [UnauthenticatedError, 401],
  [AccountSuspendedError, 403],
  [ForbiddenError, 403],
  [NotFoundError, 404],
  [ConflictError, 409],
  [ContentRejectedError, 422],
  [UploadValidationError, 422],
  // 413 y no 422: el archivo puede ser perfectamente válido, solo demasiado grande.
  [UploadTooLargeError, 413],
  [TooManyRequestsError, 429],
  // 503 y no 500: no es un fallo, es una pieza que falta por configurar en el servidor. El mensaje
  // dice cuál, para que quien despliega no tenga que ir a buscarlo a Sentry.
  [StripeNotConfiguredError, 503],
];

export type ApiErrorBody = {
  error: string;
  message: string;
  request_id?: string;
};

/**
 * Convierte cualquier excepción en una respuesta JSON.
 *
 * Los errores conocidos llevan su mensaje tal cual: están redactados para que el usuario los lea
 * ("Tu mensaje contiene lenguaje que no permitimos"), y esconderlos dejaría a la app sin nada que
 * mostrar. Los desconocidos son 500 con un mensaje genérico y un `request_id`: el detalle va a
 * Sentry, nunca al cliente, porque un stack trace en la respuesta filtra rutas y estructura interna.
 */
export function toErrorResponse(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: "validacion",
        message: "Los datos enviados no son válidos.",
        // Los detalles de Zod nombran los campos del contrato público (`bookingId`, `reason`), no
        // estructura interna, y sin ellos depurar el cliente móvil es adivinar.
        detalles: err.issues.map((i) => ({
          campo: i.path.join("."),
          problema: i.message,
        })),
      },
      { status: 400 },
    );
  }

  for (const [Clase, estado] of ESTADOS) {
    if (err instanceof Clase) {
      return NextResponse.json(
        { error: nombreDeError(Clase.name), message: err.message },
        { status: estado },
      );
    }
  }

  const requestId = randomUUID();
  Sentry.captureException(err, { tags: { request_id: requestId } });
  console.error(
    JSON.stringify({
      request_id: requestId,
      message: err instanceof Error ? err.message : String(err),
    }),
  );

  return NextResponse.json(
    {
      error: "error_interno",
      message: "Algo salió mal. Inténtalo de nuevo.",
      request_id: requestId,
    },
    { status: 500 },
  );
}

/** `NotFoundError` → `no_encontrado`. Código estable para que el cliente ramifique sin parsear texto. */
function nombreDeError(claseName: string): string {
  const mapa: Record<string, string> = {
    UnauthenticatedError: "no_autenticado",
    AccountSuspendedError: "cuenta_suspendida",
    ForbiddenError: "prohibido",
    NotFoundError: "no_encontrado",
    ConflictError: "conflicto",
    ContentRejectedError: "contenido_rechazado",
    UploadValidationError: "archivo_invalido",
    UploadTooLargeError: "archivo_muy_grande",
    TooManyRequestsError: "demasiadas_peticiones",
    StripeNotConfiguredError: "pagos_no_configurados",
  };
  return mapa[claseName] ?? "error";
}
