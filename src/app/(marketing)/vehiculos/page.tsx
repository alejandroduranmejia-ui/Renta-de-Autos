import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { VehicleResultCard } from "@/components/vehicles/vehicle-result-card";
import { VehicleSearchBar } from "@/components/vehicles/vehicle-search-bar";
import { parseIsoDate } from "@/lib/date";
import { getSession } from "@/server/auth/session";
import {
  listActiveVehicles,
  listActiveZones,
  type VehicleSort,
} from "@/server/vehicles/queries";

export const metadata: Metadata = {
  title: "Vehículos disponibles",
  description:
    "Vehículos de particulares con identidad y documentos verificados, disponibles para rentar por día.",
};

const SORT_LABELS: Record<VehicleSort, string> = {
  precio_asc: "Precio: menor primero",
  precio_desc: "Precio: mayor primero",
  recientes: "Más recientes",
};

function isSort(value: string | undefined): value is VehicleSort {
  return (
    value === "precio_asc" || value === "precio_desc" || value === "recientes"
  );
}

/** `searchParams` entrega string cuando el parámetro viene una vez y string[] cuando se repite —
 * los checkboxes de tipo y combustible se repiten, así que siempre se normaliza a arreglo. */
function toArray(value: string | string[] | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [value];
}

type Params = {
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  zone?: string;
  vehicleType?: string | string[];
  transmission?: string;
  fuelType?: string | string[];
  minSeats?: string;
  sort?: string;
  page?: string;
};

/** Conserva los filtros actuales al cambiar de página o de orden. */
function buildQuery(params: Params, overrides: Record<string, string>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      query.append(key, item);
    }
  }
  for (const [key, value] of Object.entries(overrides)) {
    query.delete(key);
    query.set(key, value);
  }
  return `/vehiculos?${query.toString()}`;
}

export default async function VehiculosPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const [params, session] = await Promise.all([searchParams, getSession()]);
  // Sin sesión no hay bloqueos que aplicar y la consulta se ahorra el trabajo (guideline 1.2).
  const viewerId = session?.user.id;

  const vehicleType = toArray(params.vehicleType);
  const fuelType = toArray(params.fuelType);
  const sort = isSort(params.sort) ? params.sort : "precio_asc";

  const [page, zones] = await Promise.all([
    listActiveVehicles({
      viewerId,
      from: params.from ? parseIsoDate(params.from) : undefined,
      to: params.to ? parseIsoDate(params.to) : undefined,
      minPriceCents: params.minPrice
        ? Number(params.minPrice) * 100
        : undefined,
      maxPriceCents: params.maxPrice
        ? Number(params.maxPrice) * 100
        : undefined,
      zone: params.zone || undefined,
      vehicleTypes: vehicleType,
      transmission: params.transmission || undefined,
      fuelTypes: fuelType,
      minSeats: params.minSeats ? Number(params.minSeats) : undefined,
      sort,
      page: params.page ? Number(params.page) : 1,
    }),
    listActiveZones(),
  ]);

  const hasFilters = Boolean(
    params.from ||
      params.to ||
      params.minPrice ||
      params.maxPrice ||
      params.zone ||
      vehicleType?.length ||
      params.transmission ||
      fuelType?.length ||
      params.minSeats,
  );

  const from = params.from ? parseIsoDate(params.from) : undefined;
  const to = params.to ? parseIsoDate(params.to) : undefined;
  const tripDates = from && to ? { from, to } : undefined;

  return (
    <div className="flex w-full flex-col">
      {/* Barra de filtros del handoff (§2): pegada bajo la nav, con borde arriba y abajo. */}
      <div className="border-b border-border">
        <div className="shell flex flex-col gap-4 py-4">
          <VehicleSearchBar
            values={{
              from: params.from,
              to: params.to,
              minPrice: params.minPrice,
              maxPrice: params.maxPrice,
              zone: params.zone,
              vehicleType,
              transmission: params.transmission,
              fuelType,
              minSeats: params.minSeats,
              sort,
            }}
            zones={zones}
            hasFilters={hasFilters}
          />

          <div className="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-2 text-sm text-muted-foreground">
            <span>
              {page.total}{" "}
              {page.total === 1
                ? "vehículo disponible"
                : "vehículos disponibles"}
            </span>
            <nav className="flex flex-wrap items-center gap-1">
              <span className="pr-1">Ordenar:</span>
              {(Object.keys(SORT_LABELS) as VehicleSort[]).map((key) => (
                <Link
                  key={key}
                  href={buildQuery(params, { sort: key, page: "1" })}
                  aria-current={sort === key ? "true" : undefined}
                  className={
                    sort === key
                      ? "rounded-full px-3 py-1 font-medium text-foreground"
                      : "rounded-full px-3 py-1 transition-colors hover:text-foreground"
                  }
                >
                  {SORT_LABELS[key]}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>

      <div className="shell flex flex-col gap-4.5 py-6">
        <h1 className="sr-only">Vehículos disponibles</h1>

        <p className="flex items-center gap-2 text-[13px] text-success">
          <ShieldCheck className="size-4" />
          Todo vehículo publicado tiene la identidad de su dueño y los
          documentos del vehículo verificados por nosotros.
        </p>

        {page.items.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            {hasFilters
              ? "Ningún vehículo coincide con esa búsqueda."
              : "Todavía no hay vehículos publicados."}
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {page.items.map((vehicle) => (
              <li key={vehicle.id} className="flex">
                <VehicleResultCard vehicle={vehicle} tripDates={tripDates} />
              </li>
            ))}
          </ul>
        )}

        {page.pageCount > 1 && (
          <nav className="flex items-center justify-center gap-3 pt-6">
            {page.page > 1 && (
              <Link
                href={buildQuery(params, { page: String(page.page - 1) })}
                className="rounded-full border border-foreground/85 px-5 py-2.25 text-sm font-medium transition-colors hover:bg-foreground/5"
              >
                Anterior
              </Link>
            )}
            <span className="text-sm text-muted-foreground">
              Página {page.page} de {page.pageCount}
            </span>
            {page.page < page.pageCount && (
              <Link
                href={buildQuery(params, { page: String(page.page + 1) })}
                className="rounded-full border border-foreground/85 px-5 py-2.25 text-sm font-medium transition-colors hover:bg-foreground/5"
              >
                Siguiente
              </Link>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
