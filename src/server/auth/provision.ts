import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { deriveDisplayName } from "@/server/auth/display-name";

// Aprovisionamiento just-in-time de la fila local de `users`, extraído de `guards.ts` al construir
// la API de la app de iPhone.
//
// Existe separado porque ahora hay DOS formas de llegar hasta aquí —cookie de sesión en la web,
// `Authorization: Bearer` en la app— y son dos archivos distintos los que resuelven al actor. Si
// cada uno tuviera su copia de esta lógica, bastaría con arreglar un caso en uno solo para que web
// y móvil aprovisionaran usuarios de forma distinta: nombres derivados con reglas diferentes,
// cuentas borradas resucitando por un lado y no por el otro. Un solo sitio lo decide.
//
// El webhook de Supabase, si algún día existe, sigue siendo un atajo y nunca la única garantía
// (blueprint.md §8).

export type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

/** La fila de `users`, tal como la devuelve Drizzle. */
export type ProvisionedUser = typeof users.$inferSelect;

/**
 * Devuelve la fila local del usuario, creándola si es su primera vez.
 *
 * Devuelve `null` cuando la cuenta ya fue eliminada (guideline 5.1.1(v)). Quien llama decide qué
 * significa eso: la web redirige al login, la API responde 401. Lo que no puede pasar —y por eso el
 * `null` es explícito en vez de una excepción silenciosa— es que la rama de creación de abajo se
 * ejecute para una cuenta borrada: recrearía la fila con los datos frescos de Supabase y desharía
 * la seudonimización que el usuario pidió.
 */
export async function provisionUser(
  authUser: AuthUser,
): Promise<ProvisionedUser | null> {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.id, authUser.id))
    .limit(1);

  if (existing) {
    return existing.deletedAt ? null : existing;
  }

  const [created] = await db
    .insert(users)
    .values({
      id: authUser.id,
      email: authUser.email ?? "",
      // `fullName` es público: aparece como anfitrión en la ficha y como interlocutor en el chat.
      // Nunca sale del correo — ver la nota larga en display-name.ts.
      fullName: deriveDisplayName(authUser.user_metadata ?? null),
      avatarUrl: authUser.user_metadata?.avatar_url as string | undefined,
    })
    .returning();

  return created;
}
