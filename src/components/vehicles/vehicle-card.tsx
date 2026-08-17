import Image from "next/image";
import Link from "next/link";
import { formatPriceCents } from "@/lib/format";
import { quoteBooking } from "@/lib/pricing";
import { labelFor, TRANSMISSIONS, VEHICLE_TYPES } from "@/lib/vehicle-taxonomy";
import type { ActiveVehicleListing } from "@/server/vehicles/queries";

/**
 * Tarjeta vertical del catálogo (handoff §1, paso 4): foto embebida con 14px de aire alrededor,
 * título y precio en la misma línea base, y una sola línea de metadatos.
 *
 * La foto va **dentro** del acolchado, no a sangre: es lo que da el aspecto de objeto plateado
 * con la foto montada encima, en vez de una imagen con una etiqueta debajo.
 */
export function VehicleCard({
  vehicle,
  tripDates,
}: {
  vehicle: ActiveVehicleListing;
  tripDates?: { from: Date; to: Date };
}) {
  // Con fechas elegidas se muestra el total del viaje, que es lo que la persona compara de
  // verdad; el precio por día queda de apoyo. Sin fechas no hay total que mostrar.
  const quote =
    tripDates && tripDates.to > tripDates.from
      ? quoteBooking({
          dailyPriceCents: vehicle.dailyPriceCents,
          startsAt: tripDates.from,
          endsAt: tripDates.to,
        })
      : null;

  const meta = [
    vehicle.zone,
    labelFor(VEHICLE_TYPES, vehicle.vehicleType),
    labelFor(TRANSMISSIONS, vehicle.transmission),
    `${vehicle.seats} plazas`,
  ].filter(Boolean);

  return (
    <Link
      href={`/vehiculos/${vehicle.id}`}
      data-reveal
      className="surface group flex flex-col gap-2.75 p-3.5 transition-[transform,box-shadow] duration-300 ease-brand hover:-translate-y-1 hover:shadow-floating"
    >
      <div className="h-[170px] overflow-hidden rounded-[13px]">
        {vehicle.photoUrl ? (
          <Image
            src={vehicle.photoUrl}
            alt={`${vehicle.make} ${vehicle.model}`}
            width={560}
            height={340}
            className="size-full object-cover transition-transform duration-550 ease-brand group-hover:scale-106"
          />
        ) : (
          <div className="surface-photo flex size-full items-center justify-center font-mono text-[11px] text-text-muted">
            SIN FOTO
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[17px] font-bold">
          {vehicle.make} {vehicle.model} · {vehicle.year}
        </span>
        <span className="shrink-0 text-[15px]">
          {formatPriceCents(vehicle.dailyPriceCents, vehicle.currency)}
          <span className="text-text-muted">/día</span>
        </span>
      </div>

      <span className="text-sm text-muted-foreground">{meta.join(" · ")}</span>

      {quote && (
        <span className="text-sm font-medium text-foreground">
          {formatPriceCents(quote.subtotalCents, vehicle.currency)} total
          <span className="font-normal text-muted-foreground">
            {" "}
            por {quote.days} {quote.days === 1 ? "día" : "días"}
          </span>
        </span>
      )}
    </Link>
  );
}
