import { z } from "zod";

// Lectura de un archivo subido desde la app. Lo comparten los tres endpoints con cámara: documento
// de identidad, fotos del vehículo y documentos del vehículo.
//
// Esos tres endpoints son, además, buena parte de la defensa frente a la guideline 4.2 de la App
// Store ("minimum functionality"): lo que distingue esta app de un envoltorio de la web es que usa
// la cámara del teléfono de verdad. Si esto no funciona, el argumento se cae.

/**
 * Tope de tamaño. 12 MB cubre de sobra una foto de un iPhone reciente (~4 MB en HEIC, ~8 MB
 * convertida a JPEG) y corta la subida de un vídeo por error, que es el accidente habitual cuando
 * el selector permite ambos.
 *
 * No sustituye a la validación de contenido: `validateUpload` en la capa de servicio inspecciona
 * los bytes reales para decidir si es una imagen o un PDF, porque tanto el nombre del archivo como
 * el `Content-Type` que manda el cliente son manipulables (auditoría del 2026-08-08).
 */
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export class UploadTooLargeError extends Error {}

export type UploadedFile = {
  buffer: Buffer;
  fileName: string;
  contentType: string;
};

/**
 * Extrae un archivo de un `multipart/form-data`.
 *
 * Se comprueba el tamaño ANTES de convertir a Buffer: `arrayBuffer()` materializa el archivo entero
 * en memoria, así que validar después sería pagar el coste que se quiere evitar.
 */
export async function readUploadedFile(
  request: Request,
  campo = "archivo",
): Promise<{ file: UploadedFile; form: FormData }> {
  const form = await request.formData();
  const entrada = form.get(campo);

  if (!(entrada instanceof File) || entrada.size === 0) {
    throw new z.ZodError([
      {
        code: "custom",
        path: [campo],
        message: "Falta el archivo.",
      },
    ]);
  }

  if (entrada.size > MAX_UPLOAD_BYTES) {
    throw new UploadTooLargeError(
      `El archivo supera el máximo de ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`,
    );
  }

  return {
    file: {
      buffer: Buffer.from(await entrada.arrayBuffer()),
      fileName: entrada.name,
      contentType: entrada.type,
    },
    form,
  };
}
