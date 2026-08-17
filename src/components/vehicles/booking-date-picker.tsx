"use client";

import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { parseIsoDate, toIsoDate } from "@/lib/date";
import { formatPriceCents } from "@/lib/format";
import { quoteBooking } from "@/lib/pricing";
import { createBooking } from "@/server/bookings/mutations";

function formatShort(date: Date) {
  return date.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

// Panel de reserva del handoff (§3): precio a 34px, caja de fechas dividida, desglose, acción
// primaria y las notas de confianza. Las dos celdas de fecha abren el MISMO rango — dos
// selectores independientes dejarían elegir una devolución anterior a la recogida.
export function BookingDatePicker({
  vehicleId,
  dailyPriceCents,
  currency,
  pickupZone,
  unavailableDates = [],
}: {
  vehicleId: string;
  dailyPriceCents: number;
  currency: string;
  /** Zona aproximada de entrega; nunca la dirección exacta antes de reservar. */
  pickupZone?: string | null;
  /** Días "YYYY-MM-DD" que el dueño bloqueó o que ya están reservados. */
  unavailableDates?: string[];
}) {
  const [range, setRange] = useState<DateRange | undefined>();

  // Se calcula una vez: la lista viene del servidor y no cambia mientras la página está abierta.
  const [disabledDays] = useState(() =>
    unavailableDates
      .map(parseIsoDate)
      .filter((date): date is Date => date !== undefined),
  );

  // El servidor rechaza `endsAt <= startsAt` (bookings/service.ts), así que la UI exige lo mismo
  // antes de cotizar — de otro modo el botón se habilitaría para un rango que la acción rechaza.
  const hasValidRange = Boolean(
    range?.from && range?.to && range.to > range.from,
  );
  const quote =
    hasValidRange && range?.from && range?.to
      ? quoteBooking({
          dailyPriceCents,
          startsAt: range.from,
          endsAt: range.to,
        })
      : null;

  return (
    <form action={createBooking} className="panel flex flex-col gap-4.5 p-6.5">
      <div className="flex items-baseline gap-2">
        <span className="text-[34px] leading-none font-bold">
          {formatPriceCents(dailyPriceCents, currency)}
        </span>
        <span className="text-[15px] text-text-muted">por día</span>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <div className="flex">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex flex-1 flex-col gap-0.5 border-r border-border px-4 py-3.5 text-left transition-colors hover:bg-foreground/4"
              >
                <span className="eyebrow text-[11px]">Recoger</span>
                <span className="text-[15px]">
                  {range?.from ? formatShort(range.from) : "Elegir"}
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="range"
                selected={range}
                onSelect={setRange}
                numberOfMonths={2}
                disabled={[{ before: new Date() }, ...disabledDays]}
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex flex-1 flex-col gap-0.5 px-4 py-3.5 text-left transition-colors hover:bg-foreground/4"
              >
                <span className="eyebrow text-[11px]">Devolver</span>
                <span className="text-[15px]">
                  {range?.to ? formatShort(range.to) : "Elegir"}
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-0">
              <Calendar
                mode="range"
                selected={range}
                onSelect={setRange}
                numberOfMonths={2}
                disabled={[{ before: new Date() }, ...disabledDays]}
              />
            </PopoverContent>
          </Popover>
        </div>

        {pickupZone && (
          <div className="flex flex-col gap-0.5 border-t border-border px-4 py-3.5">
            <span className="eyebrow text-[11px]">Punto de entrega</span>
            <span className="text-[15px]">{pickupZone}</span>
          </div>
        )}
      </div>

      <input type="hidden" name="vehicleId" value={vehicleId} />
      {range?.from && (
        <input type="hidden" name="startsAt" value={toIsoDate(range.from)} />
      )}
      {range?.to && (
        <input type="hidden" name="endsAt" value={toIsoDate(range.to)} />
      )}

      {quote && (
        <div className="flex flex-col gap-2.25 text-[15px] text-muted-foreground">
          <div className="flex items-center justify-between">
            <span>
              {formatPriceCents(dailyPriceCents, currency)} × {quote.days}{" "}
              {quote.days === 1 ? "día" : "días"}
            </span>
            <span className="text-foreground">
              {formatPriceCents(quote.subtotalCents, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Depósito reembolsable</span>
            <span className="text-foreground">
              {formatPriceCents(quote.depositHoldCents, currency)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3 text-[18px] font-bold text-foreground">
            <span>Autorizado hoy</span>
            <span>
              {formatPriceCents(quote.authorizedTodayCents, currency)}
            </span>
          </div>
        </div>
      )}

      <Button type="submit" size="xl" disabled={!quote} className="w-full">
        Reservar
      </Button>

      <p className="text-center text-[13px] leading-relaxed text-text-muted">
        {quote
          ? `Se cobra ${formatPriceCents(quote.chargedAtEndCents, currency)} al terminar la renta; el depósito se libera si no hay daños.`
          : "El depósito se autoriza, no se cobra: se libera si no hay daños."}
      </p>

      <p className="rounded-xl bg-success-bg p-3.5 text-sm leading-relaxed text-success">
        Verificamos identidad y documentos del dueño antes de publicar. Acuerdas
        entrega y devolución por el chat de la reserva.
      </p>
    </form>
  );
}
