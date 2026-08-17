"use client";

import { Ban, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { blockUser, unblockUser } from "@/server/moderation/mutations";

// Bloquear — pieza 3 de las cinco de la guideline 1.2. A diferencia del reporte, no espera a un
// admin: surte efecto al instante. Apple espera encontrar las dos cosas, y por separado; ofrecer
// solo "reportar" es un rechazo frecuente porque deja al usuario esperando nuestra respuesta.

export function BlockButton({
  userId,
  userName,
  blocked,
}: {
  userId: string;
  userName: string;
  blocked: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (blocked) {
    return (
      <form
        action={async (formData) => {
          try {
            await unblockUser(formData);
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "No pudimos desbloquear.",
            );
          }
        }}
      >
        <input type="hidden" name="userId" value={userId} />
        <Button variant="ghost" size="sm" type="submit">
          <Undo2 className="size-3.5" />
          Desbloquear
        </Button>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </form>
    );
  }

  // Confirmación en dos pasos: bloquear cierra el chat de una reserva en curso, y hacerlo por un
  // toque accidental deja a las dos partes sin poder coordinar la entrega del vehículo.
  if (!confirming) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        onClick={() => setConfirming(true)}
      >
        <Ban className="size-3.5" />
        Bloquear
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <p className="text-sm text-foreground">
        ¿Bloquear a {userName}? Dejarán de verse las publicaciones del otro y no
        podrán escribirse.
      </p>
      <div className="flex gap-2">
        <form
          action={async (formData) => {
            try {
              await blockUser(formData);
              setConfirming(false);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "No pudimos bloquear.",
              );
            }
          }}
        >
          <input type="hidden" name="userId" value={userId} />
          <Button variant="destructive" size="sm" type="submit">
            Bloquear
          </Button>
        </form>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Cancelar
        </Button>
      </div>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
