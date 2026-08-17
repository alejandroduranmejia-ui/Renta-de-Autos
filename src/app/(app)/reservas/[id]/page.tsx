import { CalendarRange } from "lucide-react";
import { notFound } from "next/navigation";
import { ChatThread } from "@/components/app/chat-thread";
import { Badge } from "@/components/ui/badge";
import { formatPriceCents } from "@/lib/format";
import { requireUser } from "@/server/auth/guards";
import { NotFoundError } from "@/server/errors";
import { getBookingThread } from "@/server/messages/queries";

const STATUS_LABEL: Record<string, string> = {
  held: "Pendiente de pago",
  confirmed: "Confirmada",
  active: "En curso",
  completed: "Completada",
  cancelled: "Cancelada",
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function ReservaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const actor = await requireUser();

  let thread: Awaited<ReturnType<typeof getBookingThread>>;
  try {
    thread = await getBookingThread(actor, id);
  } catch (err) {
    // La consulta ya distingue "no existe" de "no es tuya" devolviendo lo mismo para ambos; aquí
    // solo se traduce a la respuesta 404 de Next.js.
    if (err instanceof NotFoundError) notFound();
    throw err;
  }

  const { booking, vehicle, counterpart, messages, blocked } = thread;

  return (
    <div className="flex flex-col gap-6">
      <div className="surface flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[30px] leading-tight">
              {vehicle.make} {vehicle.model}
            </h1>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarRange className="size-3.5" />
              {formatDate(booking.startsAt)} – {formatDate(booking.endsAt)}
            </span>
          </div>
          <Badge>{STATUS_LABEL[booking.status] ?? booking.status}</Badge>
        </div>
        <div className="flex items-baseline gap-2 border-t border-border pt-4">
          <span className="text-[22px] font-bold">
            {formatPriceCents(
              booking.priceCents + booking.depositHoldCents,
              booking.currency,
            )}
          </span>
          <span className="text-sm text-text-muted">autorizado</span>
        </div>
      </div>

      <ChatThread
        bookingId={id}
        currentUserId={actor.id}
        counterpart={counterpart}
        blocked={blocked}
        initialMessages={messages.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
