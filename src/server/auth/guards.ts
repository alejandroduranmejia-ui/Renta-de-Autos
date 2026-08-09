import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { provisionUser } from "@/server/auth/provision";
import { assertNotSuspended } from "@/server/auth/suspension";

// La única verificación de identidad que cuenta. getUser() (no getSession()) revalida el token
// contra el servidor de Auth de Supabase en cada llamada — getSession() solo decodifica la cookie
// local y no detectaría una sesión revocada por "cerrar sesión en todos los dispositivos".
export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return redirectToLogin();

  // Aprovisionamiento just-in-time, compartido con la API de la app (`provision.ts`). Devuelve
  // `null` si la cuenta ya se eliminó: un access token emitido antes del borrado sigue siendo
  // criptográficamente válido hasta una hora después, y sin esta comprobación resucitaría la fila
  // seudonimizada.
  const actor = await provisionUser(user);
  if (!actor) return redirectToLogin();

  return actor;
}

async function redirectToLogin(): Promise<never> {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "/";
  redirect(`/iniciar-sesion?next=${encodeURIComponent(pathname)}`);
}

/**
 * Identidad **y** capacidad de actuar. Es el guard de toda mutación que crea o modifica algo que
 * otro usuario verá: publicar, reservar, pagar, escribir en el chat, subir documentos.
 *
 * Existe separado de `requireUser()` porque suspender a alguien no puede dejarlo fuera de su propia
 * cuenta. La guideline 1.2 de la App Store pide poder expulsar a quien abusa, pero la 5.1.1(v) pide
 * que cualquiera pueda borrar su cuenta desde la app — y un suspendido que no puede ni entrar
 * tampoco puede borrarla. Además necesita poder leer por qué está suspendido y apelar; si todo le
 * responde con un error genérico, lo único que hace es escribir a soporte convencido de que la app
 * está rota.
 *
 * Así que la línea queda aquí: un suspendido **entra y lee**, pero no **escribe**.
 */
export async function requireActiveUser() {
  const actor = await requireUser();
  assertNotSuspended(actor);
  return actor;
}

export async function requireAdmin() {
  const actor = await requireUser();
  if (!actor.isAdmin) {
    // 404, nunca 403 — no confirmar que /admin existe a alguien sin permiso (blueprint.md §8).
    notFound();
  }
  return actor;
}
