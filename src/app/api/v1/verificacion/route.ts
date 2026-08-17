import { z } from "zod";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { readUploadedFile } from "@/server/api/upload";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import { submitVerificationCore } from "@/server/identity/service";

export { OPTIONS } from "@/server/api/handler";

// Verificación de identidad desde la cámara del teléfono.
//
// Es el dato más sensible que maneja el producto. Todo lo que lo protege vive en la capa de
// servicio y se comparte con la web, sin excepción para la app: el archivo va al bucket PRIVADO,
// la extensión y el tipo se deducen de los bytes reales (no del nombre ni del `Content-Type`, que
// el cliente controla), y solo un admin puede abrirlo con una URL firmada de 60 segundos que queda
// registrada en `audit_log`.
//
// La política de privacidad promete exactamente esto. Si este endpoint se desviara, la promesa
// dejaría de ser cierta.

const tipoSchema = z.enum(["cedula", "licencia"]);

export const POST = apiRoute(async (request) => {
  const actor = await requireActiveUserFromToken(request);
  // Cada envío escribe un archivo en el bucket privado. 5 cada 10 minutos deja reintentar cuando la
  // primera foto salió movida —lo normal con la cámara en la mano— y corta el llenado del
  // almacenamiento.
  await limitarPorActor("verificacion", actor.id, 5, 600);

  const { file, form } = await readUploadedFile(request);
  const documentType = tipoSchema.parse(form.get("tipo"));

  const creada = await submitVerificationCore(actor, {
    documentType,
    file: file.buffer,
    fileName: file.fileName,
    contentType: file.contentType,
  });

  // Nunca se devuelve `filePath`: es la ruta dentro del bucket privado y el cliente no tiene nada
  // que hacer con ella.
  return ok({ id: creada.id, estado: creada.status }, 201);
});
