import { apiRoute, limitarPorActor, ok } from "@/server/api/handler";
import { paramsIdSchema } from "@/server/api/schemas";
import { readUploadedFile } from "@/server/api/upload";
import { requireActiveUserFromToken } from "@/server/auth/bearer";
import { addVehiclePhotoCore } from "@/server/vehicles/service";

export { OPTIONS } from "@/server/api/handler";

// Fotos del vehículo, tomadas con la cámara. Van al bucket PÚBLICO — su propósito es que cualquiera
// las vea en la ficha.
//
// Justamente por ser público, `addVehiclePhotoCore` inspecciona los bytes y no acepta PDF: sin esa
// validación un dueño verificado podía subir un HTML declarándolo `image/jpeg` y obtener una URL
// que lo sirviera desde el dominio de Supabase (auditoría del 2026-08-08). El endpoint no relaja
// nada de eso.
//
// Se necesitan tres fotos para poder activar una publicación (`MIN_PHOTOS_TO_ACTIVATE`), así que la
// app llama esto varias veces seguidas.
export const POST = apiRoute<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = paramsIdSchema.parse(await params);
    const actor = await requireActiveUserFromToken(request);
    await limitarPorActor("fotos", actor.id, 40, 3600);

    const { file } = await readUploadedFile(request);

    // `addVehiclePhotoCore` comprueba la propiedad del vehículo y devuelve 404 —nunca 403— si es
    // de otro.
    const foto = await addVehiclePhotoCore(actor, id, {
      file: file.buffer,
      fileName: file.fileName,
      contentType: file.contentType,
    });

    return ok({ foto }, 201);
  },
);
