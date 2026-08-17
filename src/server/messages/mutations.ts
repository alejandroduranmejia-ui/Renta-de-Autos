"use server";

import { z } from "zod";
import { checkAndIncrement } from "@/lib/rate-limit";
import { requireActiveUser } from "@/server/auth/guards";
import { TooManyRequestsError } from "@/server/errors";
import { sendMessageCore } from "@/server/messages/service";

const sendSchema = z.object({
  bookingId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

export async function sendMessage(formData: FormData) {
  const actor = await requireActiveUser();
  const parsed = sendSchema.parse({
    bookingId: formData.get("bookingId"),
    body: formData.get("body"),
  });

  // Por usuario, no por IP: aquí ya hay sesión, así que la identidad es más fiable que la IP y no
  // castiga a dos usuarios detrás del mismo NAT. 30/min deja conversar con holgura y corta el
  // llenado automatizado del hilo (auditoría del 2026-08-08).
  const limit = await checkAndIncrement(`mensajes:${actor.id}`, 30, 60);
  if (!limit.allowed) {
    throw new TooManyRequestsError(
      "Estás enviando mensajes muy rápido. Espera un momento.",
    );
  }

  await sendMessageCore(actor, parsed);
}
