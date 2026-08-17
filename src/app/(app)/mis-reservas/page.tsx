import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPriceCents } from "@/lib/format";
import { requireUser } from "@/server/auth/guards";
import { listMyBookings, type MyBooking } from "@/server/bookings/queries";
import { startBookingCheckout } from "@/server/payments/mutations";

const STATUS_LABEL: Record<string, string> = {
  held: "Pendiente de pago",
  confirmed: "Confirmada",
  active: "En curso",
  completed: "Completada",
  cancelled: "Cancelada",
};

const STATUS_VARIANT: Record<
  string,
  "default" | "secondary" | "outline" | "destructive" | "success"
> = {
  held: "outline",
  confirmed: "success",
  active: "default",
  completed: "secondary",
  cancelled: "destructive",
};

/** Estados que siguen vivos: son los que pueden ocupar la tarjeta destacada. */
const OPEN_STATUSES = new Set(["held", "confirmed", "active"]);

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function canPay(booking: MyBooking) {
  if (booking.status !== "held") return false;
  if (!booking.holdExpiresAt) return true;
  return booking.holdExpiresAt > new Date();
}

function daysUntil(date: Date) {
  const ms = date.getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

export default async function MisReservasPage({
  searchParams,
}: {
  searchParams: Promise<{ creada?: string; pago?: string }>;
}) {
  const actor = await requireUser();
  const { creada, pago } = await searchParams;
  const bookings = await listMyBookings(actor.id);

  // La reserva próxima ocupa la tarjeta oscura del handoff (§6); el resto va a la lista de
  // «Anteriores». Se elige la primera abierta que aún no ha terminado.
  const featured = bookings.find(
    (b) => OPEN_STATUSES.has(b.status) && b.endsAt > new Date(),
  );
  const rest = bookings.filter((b) => b.id !== featured?.id);

  return (
    <div className="flex flex-col gap-5.5">
      {/* Confirmación (handoff §5): pill de estado, titular serif y el «qué sigue». Vive aquí
          porque el pago es un Checkout hospedado de Stripe y el usuario vuelve a esta página —
          no hay una ruta de confirmación propia que rediseñar. */}
      {pago === "exitoso" ? (
        <div className="flex flex-col gap-4.5 pb-2">
          <span className="eyebrow w-fit rounded-full bg-success-bg px-3.75 py-2 text-[13px] text-success">
            Reserva confirmada
          </span>
          <h1 className="font-display text-[38px] leading-none sm:text-[52px]">
            Listo. Tu reserva quedó pagada.
          </h1>
          <p className="max-w-[520px] text-[18px] leading-relaxed text-muted-foreground">
            Te llega el detalle por correo. Acuerda la entrega con el dueño por
            el chat de la reserva; el depósito se libera al devolver el vehículo
            si no hay daños.
          </p>
        </div>
      ) : (
        <h1 className="font-display text-[32px] sm:text-[38px]">
          Tus reservas
        </h1>
      )}

      {creada && (
        <p className="rounded-lg bg-success-bg px-3.5 py-2.5 text-sm text-success">
          Reserva creada — complétala pagando antes de que expire.
        </p>
      )}
      {pago === "cancelado" && (
        <p className="rounded-lg bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
          Pago cancelado — tu reserva sigue pendiente.
        </p>
      )}

      {bookings.length === 0 && (
        <p className="text-muted-foreground">Aún no tienes reservas.</p>
      )}

      {featured && (
        <div
          data-reveal
          className="surface-dark flex flex-col gap-6 p-6.5 lg:flex-row lg:items-center"
        >
          <div className="relative h-30 w-full shrink-0 overflow-hidden rounded-xl bg-ink-3 lg:w-45">
            {featured.photoUrl && (
              <Image
                src={featured.photoUrl}
                alt={featured.vehicleName}
                fill
                className="object-cover"
              />
            )}
          </div>

          <div className="flex flex-1 flex-col gap-1.5">
            <span className="text-[13px] tracking-[0.1em] text-[#9aa3a9] uppercase">
              {featured.status === "active"
                ? "En curso"
                : `En ${daysUntil(featured.startsAt)} días`}{" "}
              · {STATUS_LABEL[featured.status] ?? featured.status}
            </span>
            <h2 className="font-display text-[30px] leading-tight">
              {featured.vehicleName}
            </h2>
            <p className="text-[15px] text-[#b7bec3]">
              {formatDate(featured.startsAt)} → {formatDate(featured.endsAt)} ·{" "}
              {formatPriceCents(
                featured.priceCents + featured.depositHoldCents,
                featured.currency,
              )}{" "}
              autorizado
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2.5">
            {canPay(featured) ? (
              <>
                <form action={startBookingCheckout}>
                  <input type="hidden" name="bookingId" value={featured.id} />
                  <Button type="submit" variant="light" className="w-full">
                    Pagar reserva
                  </Button>
                </form>
                <span className="text-center text-[13px] text-[#9aa3a9]">
                  {featured.holdExpiresAt
                    ? `Se libera el ${formatDate(featured.holdExpiresAt)}`
                    : "Completa el pago para confirmarla"}
                </span>
              </>
            ) : (
              <span className="text-center text-[13px] text-[#9aa3a9]">
                Acuerda la entrega por el chat
              </span>
            )}
            <Link
              href={`/reservas/${featured.id}`}
              className="rounded-md border border-[#4c5257] px-6.5 py-3 text-center text-[15px] transition-colors hover:bg-white/5"
            >
              Ver detalles
            </Link>
          </div>
        </div>
      )}

      {rest.length > 0 && (
        <>
          <span className="eyebrow pt-2">Anteriores</span>
          <ul className="flex flex-col gap-3">
            {rest.map((booking) => (
              <li
                key={booking.id}
                data-reveal="row"
                className="surface flex flex-col gap-5 rounded-xl p-4.5 transition-[transform,box-shadow] duration-300 ease-brand hover:-translate-y-1 hover:shadow-floating sm:flex-row sm:items-center"
              >
                <div className="relative h-20 w-full shrink-0 overflow-hidden rounded-md surface-photo sm:w-30">
                  {booking.photoUrl && (
                    <Image
                      src={booking.photoUrl}
                      alt={booking.vehicleName}
                      fill
                      className="object-cover"
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-1">
                  <Link
                    href={`/reservas/${booking.id}`}
                    className="text-[18px] font-bold hover:underline"
                  >
                    {booking.vehicleName}
                  </Link>
                  <span className="text-sm text-muted-foreground">
                    {formatDate(booking.startsAt)} –{" "}
                    {formatDate(booking.endsAt)} ·{" "}
                    {formatPriceCents(booking.priceCents, booking.currency)} de
                    renta ·{" "}
                    {formatPriceCents(
                      booking.depositHoldCents,
                      booking.currency,
                    )}{" "}
                    de depósito reembolsable
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <Badge variant={STATUS_VARIANT[booking.status]}>
                    {STATUS_LABEL[booking.status] ?? booking.status}
                  </Badge>
                  {canPay(booking) && (
                    <form action={startBookingCheckout}>
                      <input
                        type="hidden"
                        name="bookingId"
                        value={booking.id}
                      />
                      <Button type="submit" variant="outline" size="pill">
                        Pagar
                      </Button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
