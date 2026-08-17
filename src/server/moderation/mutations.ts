"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkAndIncrement } from "@/lib/rate-limit";
import { requireAdmin, requireUser } from "@/server/auth/guards";
import { TooManyRequestsError } from "@/server/errors";
import {
  blockUserCore,
  REPORT_REASONS,
  reinstateUserCore,
  reportContentCore,
  resolveReportCore,
  unblockUserCore,
} from "@/server/moderation/service";

// Wrappers "use server": resuelven el actor, parsean el FormData y delegan en service.ts. Ninguna
// regla de negocio vive aquí (CLAUDE.md, regla 6).

const reportSchema = z.object({
  targetType: z.enum(["vehicle", "message", "user"]),
  targetId: z.string().uuid(),
  reason: z.enum(REPORT_REASONS),
  note: z.string().trim().max(1000).optional(),
});

export async function reportContent(formData: FormData) {
  const actor = await requireUser();

  // Reportar es la vía que la App Store exige tener siempre abierta, así que el límite es holgado:
  // corta el llenado automatizado de la cola sin estorbarle a alguien que denuncia varias cosas en
  // una misma sesión (por ejemplo, cinco mensajes seguidos de un mismo acosador).
  const limit = await checkAndIncrement(`reporte:${actor.id}`, 20, 3600);
  if (!limit.allowed) {
    throw new TooManyRequestsError(
      "Has enviado muchos reportes seguidos. Espera un momento e inténtalo de nuevo.",
    );
  }

  const parsed = reportSchema.parse({
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
    reason: formData.get("reason"),
    note: formData.get("note") || undefined,
  });

  await reportContentCore(actor, parsed);
}

const blockSchema = z.object({ userId: z.string().uuid() });

export async function blockUser(formData: FormData) {
  const actor = await requireUser();
  const { userId } = blockSchema.parse({ userId: formData.get("userId") });

  await blockUserCore(actor, userId);

  // El bloqueo cambia qué vehículos ve el usuario y si el chat sigue abierto: sin revalidar, la
  // lista y el hilo se quedarían mostrando al bloqueado hasta un refresh manual.
  revalidatePath("/vehiculos");
  revalidatePath("/mis-reservas");
  revalidatePath("/cuenta");
}

export async function unblockUser(formData: FormData) {
  const actor = await requireUser();
  const { userId } = blockSchema.parse({ userId: formData.get("userId") });

  await unblockUserCore(actor, userId);

  revalidatePath("/vehiculos");
  revalidatePath("/cuenta");
}

const resolveSchema = z.object({
  reportId: z.string().uuid(),
  decision: z.enum(["actioned", "dismissed"]),
  hideTarget: z.boolean(),
  suspendOffender: z.boolean(),
  resolutionNote: z.string().trim().max(1000).optional(),
});

export async function resolveReport(formData: FormData) {
  const admin = await requireAdmin();

  const parsed = resolveSchema.parse({
    reportId: formData.get("reportId"),
    decision: formData.get("decision"),
    // Un checkbox no marcado sencillamente no viaja en el FormData, así que la ausencia es `false`.
    hideTarget: formData.get("hideTarget") === "on",
    suspendOffender: formData.get("suspendOffender") === "on",
    resolutionNote: formData.get("resolutionNote") || undefined,
  });

  await resolveReportCore(admin, parsed);
  revalidatePath("/admin/reportes");
  revalidatePath("/vehiculos");
}

export async function reinstateUser(formData: FormData) {
  const admin = await requireAdmin();
  const { userId } = blockSchema.parse({ userId: formData.get("userId") });

  await reinstateUserCore(admin, userId);
  revalidatePath("/admin/reportes");
}
