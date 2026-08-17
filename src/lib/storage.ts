import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

// Cliente de service_role — ignora RLS y solo se usa server-side. El bucket "private" nunca es
// público; nada en este proyecto genera una URL pública para él (blueprint.md §8, §14).
function serviceClient() {
  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export async function uploadPrivate(
  path: string,
  file: Buffer,
  contentType: string,
) {
  const { error } = await serviceClient()
    .storage.from("private")
    .upload(path, file, { contentType, upsert: false });
  if (error) throw error;
  return path;
}

export async function getSignedUrl(path: string, ttlSeconds: number) {
  const { data, error } = await serviceClient()
    .storage.from("private")
    .createSignedUrl(path, ttlSeconds);
  if (error) throw error;
  return data.signedUrl;
}

// Bucket público — solo para fotos de vehículos, nunca para documentos de identidad o del
// vehículo (blueprint.md §4).
export async function uploadPublicPhoto(
  path: string,
  file: Buffer,
  contentType: string,
) {
  const { error } = await serviceClient()
    .storage.from("vehicle-photos")
    .upload(path, file, { contentType, upsert: false });
  if (error) throw error;
  const { data } = serviceClient()
    .storage.from("vehicle-photos")
    .getPublicUrl(path);
  return data.publicUrl;
}

export function getPublicPhotoUrl(path: string) {
  const { data } = serviceClient()
    .storage.from("vehicle-photos")
    .getPublicUrl(path);
  return data.publicUrl;
}

// Borrado de objetos — lo pide el borrado de cuenta (guideline 5.1.1(v) de la App Store): una
// cédula subida al bucket privado es justamente el dato que alguien quiere que desaparezca cuando
// pide que se borre su cuenta, y una fila borrada en Postgres no borra el archivo.
//
// Es la ÚNICA operación destructiva sobre almacenamiento en todo el repo. No se expone una versión
// genérica con el bucket como parámetro a propósito: dos funciones con el bucket fijo hacen
// imposible borrar del bucket equivocado por un argumento mal pasado.

export async function deletePrivateObjects(paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await serviceClient().storage.from("private").remove(paths);
  if (error) throw error;
}

export async function deletePublicPhotos(paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await serviceClient()
    .storage.from("vehicle-photos")
    .remove(paths);
  if (error) throw error;
}

/**
 * Borra al usuario del servidor de Auth de Supabase.
 *
 * Es el último paso del borrado de cuenta y el que de verdad cierra la puerta: mientras el usuario
 * exista en `auth.users` puede volver a entrar, y su próximo `requireUser()` recrearía la fila local
 * con los datos de Supabase, deshaciendo la seudonimización.
 */
export async function deleteAuthUser(userId: string) {
  const { error } = await serviceClient().auth.admin.deleteUser(userId);
  if (!error) return;

  // "No existe" no es un fallo aquí: es el estado que se buscaba. Pasa de verdad cuando un borrado
  // anterior murió después de este paso y el usuario reintenta — sin esta tolerancia, la cuenta se
  // quedaría atascada para siempre sin poder completar su propio borrado, que es justo lo que la
  // guideline 5.1.1(v) prohíbe.
  const status = (error as { status?: number }).status;
  if (status === 404) return;
  throw error;
}
