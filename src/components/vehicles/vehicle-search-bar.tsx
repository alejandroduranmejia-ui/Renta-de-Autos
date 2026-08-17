"use client";

import { SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { parseIsoDate, toIsoDate } from "@/lib/date";
import {
  FUEL_TYPES,
  TRANSMISSIONS,
  VEHICLE_TYPES,
} from "@/lib/vehicle-taxonomy";

function formatShort(date: Date) {
  return date.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

// Casilla presentada como píldora (handoff §2: la barra de filtros son chips, no casillas). El
// `input` sigue existiendo y conserva su nombre, así que el formulario GET no cambia de contrato:
// solo se esconde visualmente y el estado marcado se pinta con `has-[:checked]`.
const CHIP_CHECKBOX =
  "cursor-pointer rounded-full border border-border-strong px-4 py-2 text-sm text-muted-foreground transition-colors select-none hover:border-foreground/40 has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-[#f7f8f9] dark:has-[:checked]:border-foreground dark:has-[:checked]:bg-foreground dark:has-[:checked]:text-background";

export type SearchBarValues = {
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  zone?: string;
  vehicleType?: string[];
  transmission?: string;
  fuelType?: string[];
  minSeats?: string;
  sort?: string;
};

// Sigue siendo un `<form method="get">`: los filtros viven en la URL, así una búsqueda se puede
// compartir y el botón "atrás" del navegador funciona. Lo único con estado de cliente es el
// calendario (que no tiene equivalente nativo) y el desplegable de filtros avanzados.
export function VehicleSearchBar({
  values,
  zones,
  hasFilters,
}: {
  values: SearchBarValues;
  zones: string[];
  hasFilters: boolean;
}) {
  const [range, setRange] = useState<DateRange | undefined>(
    values.from
      ? {
          from: parseIsoDate(values.from),
          to: values.to ? parseIsoDate(values.to) : undefined,
        }
      : undefined,
  );
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      values.vehicleType?.length ||
        values.transmission ||
        values.fuelType?.length ||
        values.minSeats,
    ),
  );

  return (
    <form action="/vehiculos" method="get" className="flex flex-col gap-4">
      {/* Buscador colapsado del handoff (§2): dos campos y la acción, dentro de una caja plata
          de radio 14 con divisor de 1px. */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="surface flex flex-1 flex-wrap items-stretch gap-0.5 rounded-lg p-1.5 shadow-none">
          <label className="flex cursor-pointer flex-col gap-0.5 px-4.5 py-2">
            <span className="eyebrow text-[11px]">Dónde</span>
            <select
              name="zone"
              defaultValue={values.zone ?? ""}
              className="cursor-pointer border-0 bg-transparent text-[15px] outline-none"
            >
              <option value="">Toda la ciudad</option>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </label>

          <div className="my-1.5 hidden w-px bg-border sm:block" />

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex flex-col gap-0.5 px-4.5 py-2 text-left"
              >
                <span className="eyebrow text-[11px]">Cuándo</span>
                <span className="text-[15px]">
                  {range?.from ? (
                    range.to ? (
                      <>
                        {formatShort(range.from)} – {formatShort(range.to)}
                      </>
                    ) : (
                      formatShort(range.from)
                    )
                  ) : (
                    "Cualquier fecha"
                  )}
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="range"
                selected={range}
                onSelect={setRange}
                numberOfMonths={2}
                disabled={{ before: new Date() }}
              />
            </PopoverContent>
          </Popover>

          {range?.from && (
            <input type="hidden" name="from" value={toIsoDate(range.from)} />
          )}
          {range?.to && (
            <input type="hidden" name="to" value={toIsoDate(range.to)} />
          )}

          <div className="flex items-center pl-2">
            <Button type="submit" size="lg">
              Actualizar
            </Button>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="pill"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((open) => !open)}
        >
          <SlidersHorizontal className="size-4" />
          Más filtros
        </Button>

        {hasFilters && (
          <Button type="button" variant="ghost" size="pill" asChild>
            <Link href="/vehiculos">
              <X className="size-4" />
              Limpiar
            </Link>
          </Button>
        )}
      </div>

      {showAdvanced && (
        <div className="surface flex flex-col gap-6 p-5.5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="minPrice"
                className="eyebrow text-[11px] font-normal"
              >
                Precio mín. / día
              </Label>
              <Input
                id="minPrice"
                name="minPrice"
                type="number"
                min={0}
                placeholder="$0"
                defaultValue={values.minPrice}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="maxPrice"
                className="eyebrow text-[11px] font-normal"
              >
                Precio máx. / día
              </Label>
              <Input
                id="maxPrice"
                name="maxPrice"
                type="number"
                min={0}
                placeholder="Sin límite"
                defaultValue={values.maxPrice}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="minSeats"
                className="eyebrow text-[11px] font-normal"
              >
                Puestos mínimos
              </Label>
              <Input
                id="minSeats"
                name="minSeats"
                type="number"
                min={1}
                max={20}
                placeholder="Cualquiera"
                defaultValue={values.minSeats}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="transmission"
                className="eyebrow text-[11px] font-normal"
              >
                Transmisión
              </Label>
              <select
                id="transmission"
                name="transmission"
                defaultValue={values.transmission ?? ""}
                className="h-10 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                <option value="">Cualquiera</option>
                {Object.entries(TRANSMISSIONS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="eyebrow mb-2">Tipo de vehículo</legend>
            <div className="flex flex-wrap gap-2.25">
              {Object.entries(VEHICLE_TYPES).map(([key, label]) => (
                <label key={key} className={CHIP_CHECKBOX}>
                  <input
                    type="checkbox"
                    name="vehicleType"
                    value={key}
                    defaultChecked={values.vehicleType?.includes(key)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2.5">
            <legend className="eyebrow mb-2">Combustible</legend>
            <div className="flex flex-wrap gap-2.25">
              {Object.entries(FUEL_TYPES).map(([key, label]) => (
                <label key={key} className={CHIP_CHECKBOX}>
                  <input
                    type="checkbox"
                    name="fuelType"
                    value={key}
                    defaultChecked={values.fuelType?.includes(key)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      {/* El orden se envía con el resto del formulario para no perderse al buscar de nuevo. */}
      {values.sort && <input type="hidden" name="sort" value={values.sort} />}
    </form>
  );
}
