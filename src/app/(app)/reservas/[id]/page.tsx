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
      <div className="surface p-5">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">
              {vehicle.make} {vehicle.model}
            </h1>
            <span className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarRange className="size-3.5" />
              {formatDate(booking.startsAt)} – {formatDate(booking.endsAt)}
            </span>
          </div>
          <Badge>{STATUS_LABEL[booking.status] ?? booking.status}</Badge>
        </div>
        <p className="mt-3 text-sm font-medium text-foreground">
          {formatPriceCents(
            booking.priceCents + booking.depositHoldCents,
            booking.currency,
          )}
        </p>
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
