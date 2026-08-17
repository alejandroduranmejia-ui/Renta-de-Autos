import { MapPin } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import {
  FUEL_TYPES,
  labelFor,
  TRANSMISSIONS,
  VEHICLE_TYPES,
} from "@/lib/vehicle-taxonomy";
import type { VehicleDetail } from "@/server/vehicles/queries";

// Título en Instrument Serif 46px + fila de chips de características (handoff §3). Los campos de
// la migración 0004 son nullable, así que cada chip solo aparece si el dueño declaró el dato —
// nunca "Sin especificar". El handoff no lleva iconos dentro de los chips (§Assets: iconografía
// mínima), así que aquí tampoco.
export function VehicleHeader({ vehicle }: { vehicle: VehicleDetail }) {
  const chips = [
    vehicle.color,
    `${vehicle.seats} puestos`,
    labelFor(VEHICLE_TYPES, vehicle.vehicleType),
    labelFor(TRANSMISSIONS, vehicle.transmission),
    labelFor(FUEL_TYPES, vehicle.fuelType),
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <h1
          data-reveal
          className="font-display text-[34px] leading-[1.05] sm:text-[46px]"
        >
          {vehicle.make} {vehicle.model} · {vehicle.year}
        </h1>

        {vehicle.zone && (
          <p className="flex items-start gap-1.5 text-base text-muted-foreground">
            <MapPin className="mt-1 size-4 shrink-0" />
            <span>
              Se entrega en {vehicle.zone}
              {vehicle.pickupNotes && ` — ${vehicle.pickupNotes}`}
              {/* Zona aproximada, nunca la dirección exacta antes de reservar: eso se acuerda por
                  el chat de la reserva, igual que en Turo. */}
            </span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {chips.map((chip) => (
          <Chip key={chip}>{chip}</Chip>
        ))}
        <Chip variant="success">Documentos verificados</Chip>
      </div>
    </div>
  );
}
