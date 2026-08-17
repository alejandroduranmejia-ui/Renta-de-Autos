"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  deleteAccountCore,
  updateDisplayNameCore,
} from "@/server/account/service";
import { requireUser } from "@/server/auth/guards";
import { ConflictError } from "@/server/bookings/service";
import { ContentRejectedError } from "@/server/errors";

// Wrapper "use server": parsea, resuelve el actor y delega en service.ts (CLAUDE.md, regla 6).
//
// Usa `requireUser()` y NO `requireActiveUser()` a propósito: un usuario suspendido por moderación
// tiene que seguir pudiendo borrar su cuenta. La guideline 5.1.1(v) de la App Store no admite
// excepciones por buena conducta, y una suspensión que además atrapa a la persona dentro del
// producto es exactamente lo que Apple castiga.

// Confirmación escrita. No es teatro: borrar es irreversible y arrastra fotos, documentos y
// publicaciones. Un botón suelto detrás de un `confirm()` se toca sin querer, y el usuario no tiene
// forma de deshacerlo.
const PALABRA_CONFIRMACION = "ELIMINAR";

const deleteSchema = z.object({
  confirmation: z.literal(PALABRA_CONFIRMACION, {
    message: `Escribe ${PALABRA_CONFIRMACION} para confirmar.`,
  }),
});

const nombreSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
});

/**
 * Corrige el nombre visible.
 *
 * Usa `requireUser()` y no `requireActiveUser()`: un suspendido puede seguir ajustando sus datos
 * —no publica nada nuevo con ello— y bloquearle también esto solo añade fricción sin proteger a
 * nadie. El filtro de moderación sigue aplicándose dentro del servicio.
 */
export async function updateDisplayName(formData: FormData) {
  const actor = await requireUser();

  const parsed = nombreSchema.safeParse({
    fullName: formData.get("fullName"),
  });
  if (!parsed.success) {
    redirect("/cuenta?error=nombre_invalido");
  }

  try {
    await updateDisplayNameCore(actor, parsed.data.fullName);
  } catch (err) {
    if (err instanceof ContentRejectedError) {
      redirect("/cuenta?error=nombre_rechazado");
    }
    if (err instanceof ConflictError) {
      redirect("/cuenta?error=nombre_invalido");
    }
    throw err;
  }

  // El nombre aparece en la ficha del anfitrión y en el chat: sin revalidar, la otra parte sigue
  // viendo el anterior hasta que esas rutas se regeneren solas.
  revalidatePath("/cuenta");
  revalidatePath("/vehiculos");
  redirect("/cuenta?guardado=nombre");
}

export async function deleteAccount(formData: FormData) {
  const actor = await requireUser();

  const parsed = deleteSchema.safeParse({
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) {
    redirect("/cuenta?error=confirmacion_invalida");
  }

  try {
    await deleteAccountCore(actor);
  } catch (err) {
    // El único impedimento previsto son las reservas activas, y el usuario tiene que poder leerlo:
    // un error genérico aquí lo manda a soporte convencido de que la app está rota.
    if (err instanceof ConflictError) {
      redirect("/cuenta?error=reservas_activas");
    }
    throw err;
  }

  // La cuenta ya no existe en Supabase Auth, pero la cookie de sesión sigue en este navegador.
  // Sin este signOut la siguiente navegación intenta resolver una sesión huérfana en vez de
  // mostrar la pantalla de inicio de sesión.
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "global" });

  redirect("/?cuenta=eliminada");
}
