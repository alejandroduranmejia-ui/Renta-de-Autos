"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { reportContent } from "@/server/moderation/mutations";

// Botón de denuncia — pieza 2 de las cinco que la guideline 1.2 de la App Store exige. Aparece en
// las tres superficies con contenido de usuario: ficha de vehículo, burbuja de chat y perfil del
// anfitrión. Apple comprueba que exista y que se alcance en pocos toques desde el contenido mismo,
// no escondido en un menú de ajustes.

const REASONS = [
  { value: "spam", label: "Spam o publicidad" },
  { value: "fraude", label: "Fraude o estafa" },
  { value: "contenido_sexual", label: "Contenido sexual" },
  { value: "acoso", label: "Acoso o insultos" },
  { value: "violencia", label: "Amenazas o violencia" },
  { value: "datos_personales", label: "Datos personales de terceros" },
  { value: "otro", label: "Otro" },
] as const;

export function ReportButton({
  targetType,
  targetId,
  label = "Reportar",
}: {
  targetType: "vehicle" | "message" | "user";
  targetId: string;
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Al cerrar se vuelve al estado inicial: dejar el "gracias" pegado haría creer, la próxima
        // vez que se abra, que el reporte nuevo ya se envió.
        if (!next) {
          setState("idle");
          setMessage(null);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-label={`${label} este contenido`}
        >
          <Flag className="size-3.5" />
          {label}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80">
        {state === "sent" ? (
          <div className="flex flex-col gap-2">
            <PopoverTitle>Reporte enviado</PopoverTitle>
            <p className="text-sm text-muted-foreground">
              Lo revisamos en menos de 24 horas. Si quieres dejar de ver a esta
              persona ahora mismo, puedes bloquearla.
            </p>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            action={async (formData) => {
              try {
                await reportContent(formData);
                setState("sent");
              } catch (err) {
                setState("error");
                setMessage(
                  err instanceof Error
                    ? err.message
                    : "No pudimos enviar el reporte. Inténtalo de nuevo.",
                );
              }
            }}
          >
            <PopoverTitle>Reportar contenido</PopoverTitle>
            <input type="hidden" name="targetType" value={targetType} />
            <input type="hidden" name="targetId" value={targetId} />

            <Select name="reason" required>
              <SelectTrigger aria-label="Motivo del reporte">
                <SelectValue placeholder="Motivo" />
              </SelectTrigger>
              <SelectContent>
                {REASONS.map((reason) => (
                  <SelectItem key={reason.value} value={reason.value}>
                    {reason.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <textarea
              name="note"
              rows={3}
              maxLength={1000}
              placeholder="Cuéntanos qué pasó (opcional)"
              className="rounded-lg border border-input px-3 py-2 text-sm"
            />

            {state === "error" && message && (
              <p className="text-sm text-destructive" role="alert">
                {message}
              </p>
            )}

            <Button type="submit" size="sm">
              Enviar reporte
            </Button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
