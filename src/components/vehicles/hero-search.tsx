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
import { toIsoDate } from "@/lib/date";

function formatLong(date: Date) {
  return date.toLocaleDateString("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

const FIELD =
  "flex flex-col gap-1.5 rounded-md px-5.5 py-3.5 text-left transition-colors duration-250 hover:bg-foreground/4";

// Buscar desde la portada, sin un clic intermedio. El handoff lo convierte en el panel plata de
// cuatro zonas separadas por divisores de 1px (§1, paso 3): Dónde · Recoger · Devolver · acción.
// «Recoger» y «Devolver» son dos celdas pero un solo rango — abren el mismo calendario, porque
// dos selectores independientes dejan elegir una devolución anterior a la recogida.
export function HeroSearch({ zones }: { zones: string[] }) {
  const [range, setRange] = useState<DateRange | undefined>();

  return (
    <form
      action="/vehiculos"
      method="get"
      className="panel flex flex-col items-stretch gap-0.5 p-3.5 lg:flex-row"
    >
      <label className={`${FIELD} flex-[1.4] cursor-pointer`}>
        <span className="eyebrow">Dónde</span>
        <select
          name="zone"
          defaultValue=""
          className="cursor-pointer border-0 bg-transparent text-lg text-foreground outline-none"
        >
          <option value="">Toda la ciudad</option>
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      </label>

      <div className="my-2.5 hidden w-px bg-border lg:block" />

      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={`${FIELD} flex-1`}>
            <span className="eyebrow">Recoger</span>
            <span className="text-lg">
              {range?.from ? formatLong(range.from) : "Cualquier día"}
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

      <div className="my-2.5 hidden w-px bg-border lg:block" />

      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={`${FIELD} flex-1`}>
            <span className="eyebrow">Devolver</span>
            <span className="text-lg">
              {range?.to ? formatLong(range.to) : "Cualquier día"}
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

      <div className="flex items-center lg:pl-2.5">
        <Button type="submit" size="xl" className="btn-sheen w-full lg:w-auto">
          Ver vehículos
        </Button>
      </div>
    </form>
  );
}
