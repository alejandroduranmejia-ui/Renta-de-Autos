import Image from "next/image";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { formatPriceCents } from "@/lib/format";
import { quoteBooking } from "@/lib/pricing";
import {
  FUEL_TYPES,
  labelFor,
  TRANSMISSIONS,
  VEHICLE_TYPES,
} from "@/lib/vehicle-taxonomy";
import type { ActiveVehicleListing } from "@/server/vehicles/queries";

/**
 * Tarjeta horizontal de la lista de resultados (handoff §2): foto 250×172 a la izquierda, título
 * en Instrument Serif 26px, precio destacado arriba a la derecha, fila de chips y un pie con la
 * línea de confianza y la acción.
 *
 * La tarjeta entera es el enlace, no solo el botón — el handoff lo pide explícitamente
 * (§Interactions) y evita que el 90% de la superficie clicable no haga nada.
 */
export function VehicleResultCard({
  vehicle,
  tripDates,
}: {
  vehicle: ActiveVehicleListing;
  tripDates?: { from: Date; to: Date };
}) {
  const quote =
    tripDates && tripDates.to > tripDates.from
      ? quoteBooking({
          dailyPriceCents: vehicle.dailyPriceCents,
          startsAt: tripDates.from,
          endsAt: tripDates.to,
        })
      : null;

  const specs = [
    labelFor(TRANSMISSIONS, vehicle.transmission),
    labelFor(VEHICLE_TYPES, vehicle.vehicleType),
    labelFor(FUEL_TYPES, vehicle.fuelType),
    `${vehicle.seats} plazas`,
  ].filter(Boolean);

  return (
    <Link
      href={`/vehiculos/${vehicle.id}`}
      data-reveal
      className="surface group flex flex-col gap-5 p-4 transition-[transform,box-shadow] duration-300 ease-brand hover:-translate-y-1 hover:shadow-floating sm:flex-row"
    >
      <div className="h-[172px] shrink-0 overflow-hidden rounded-xl sm:w-[250px]">
        {vehicle.photoUrl ? (
          <Image
            src={vehicle.photoUrl}
            alt={`${vehicle.make} ${vehicle.model}`}
            width={500}
            height={344}
            className="size-full object-cover transition-transform duration-550 ease-brand group-hover:scale-106"
          />
        ) : (
          <div className="surface-photo flex size-full items-center justify-center font-mono text-[11px] text-text-muted">
            SIN FOTO
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 py-1">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="font-display text-[26px] leading-tight">
            {vehicle.make} {vehicle.model} · {vehicle.year}
          </h3>
          <div className="text-right">
            <div className="text-[22px] font-bold">
              {formatPriceCents(vehicle.dailyPriceCents, vehicle.currency)}
            </div>
            <div className="text-[13px] text-text-muted">por día</div>
          </div>
        </div>

        {vehicle.zone && (
          <p className="text-sm text-muted-foreground">{vehicle.zone}</p>
        )}

        <div className="flex flex-wrap gap-1.75 pt-1">
          {specs.map((spec) => (
            <Chip key={spec} size="sm">
              {spec}
            </Chip>
          ))}
          <Chip size="sm" variant="success">
            Documentos verificados
          </Chip>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="text-[13px] text-success">
            {quote
              ? `${formatPriceCents(quote.subtotalCents, vehicle.currency)} por ${quote.days} ${quote.days === 1 ? "día" : "días"}`
              : "Identidad del dueño verificada"}
          </span>
          <span className="rounded-full border border-foreground/85 px-5 py-2.25 text-sm font-medium whitespace-nowrap">
            Ver vehículo
          </span>
        </div>
      </div>
    </Link>
  );
}
