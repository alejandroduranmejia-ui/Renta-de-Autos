import { z } from "zod";
import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import { readUploadedFile } from "@/server/api/upload";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import { addVehicleDocumentCore } from "@/server/vehicles/service";

export { OPTIONS } from "@/server/api/handler";

// Tarjeta de propiedad y póliza de seguro (SOAT). Bucket PRIVADO, igual que la cédula: son
// documentos del dueño, no material de la publicación.
//
// Los dos tipos son exactamente los que los términos exigen tener vigentes para publicar en
// Colombia, y los que `activateVehicleCore` reclama aprobados antes de dejar activar.

const cuerpoSchema = z.object({
  tipo: z.enum(["tarjeta_circulacion", "poliza_seguro"]),
  // Fecha de vencimiento del documento. La app la lee del propio documento y la manda para que el
  // admin sepa cuándo caduca sin tener que abrirlo.
  vence: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Usa el formato AAAA-MM-DD.")
    .optional(),
});

export const POST = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);
    await limitarPorActor("documentos", actor.id, 20, 3600);

    const { file, form } = await readUploadedFile(request);
    const { tipo, vence } = cuerpoSchema.parse({
      tipo: form.get("tipo"),
      vence: form.get("vence") || undefined,
    });

    const documento = await addVehicleDocumentCore(actor, id, {
      documentType: tipo,
      file: file.buffer,
      fileName: file.fileName,
      contentType: file.contentType,
      expiresAt: vence,
    });

    // Sin `filePath`: es la ruta del bucket privado.
    return ok(
      {
        id: documento.id,
        tipo: documento.documentType,
        estado: documento.status,
      },
      201,
    );
  },
);
