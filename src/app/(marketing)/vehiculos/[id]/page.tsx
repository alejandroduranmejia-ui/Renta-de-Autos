import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportButton } from "@/components/app/report-button";
import { BookingDatePicker } from "@/components/vehicles/booking-date-picker";
import { BookingPolicies } from "@/components/vehicles/booking-policies";
import { HostCard } from "@/components/vehicles/host-card";
import { TrustBadges } from "@/components/vehicles/trust-badges";
import { VehicleFeatures } from "@/components/vehicles/vehicle-features";
import { VehicleGallery } from "@/components/vehicles/vehicle-gallery";
import { VehicleHeader } from "@/components/vehicles/vehicle-header";
import { formatPriceCents } from "@/lib/format";
import { getSession } from "@/server/auth/session";
import {
  getVehicleDetail,
  getVehicleUnavailableDates,
} from "@/server/vehicles/queries";

const ERROR_MESSAGES: Record<string, string> = {
  fechas_no_disponibles:
    "Ese rango de fechas ya no está disponible para este vehículo — elige otras fechas.",
};

// Lo que se ve cuando alguien pega el enlace en WhatsApp — el canal por el que este piloto va a
// circular de verdad. Sin esto, todas las fichas comparten el mismo título genérico del layout.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // El MISMO argumento que abajo, a propósito: `getVehicleDetail` está envuelto en `cache()` y
  // deduplica por argumentos. Pasar `viewerId` aquí y no allá (o al revés) haría dos consultas
  // distintas por petición — exactamente lo que causó el incidente de conexiones del 2026-08-02.
  const session = await getSession();
  const vehicle = await getVehicleDetail(id, session?.user.id);
  if (!vehicle) return { title: "Vehículo no disponible" };

  const name = `${vehicle.make} ${vehicle.model} ${vehicle.year}`;
  const title = `Renta un ${name}`;
  const description = `${formatPriceCents(vehicle.dailyPriceCents, vehicle.currency)} por día · ${vehicle.seats} puestos · identidad y documentos verificados.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: vehicle.photoUrls.slice(0, 1).map((url) => ({ url, alt: name })),
    },
  };
}

export default async function VehicleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }, session] = await Promise.all([
    params,
    searchParams,
    getSession(),
  ]);
  const viewerId = session?.user.id;
  const vehicle = await getVehicleDetail(id, viewerId);
  if (!vehicle) notFound();

  const unavailableDates = await getVehicleUnavailableDates(vehicle.id);

  return (
    <div className="shell flex w-full flex-col gap-9 pt-7 pb-14">
      <VehicleGallery
        photoUrls={vehicle.photoUrls}
        alt={`${vehicle.make} ${vehicle.model}`}
      />

      {/* `items-start` es lo que permite que la columna derecha sea sticky: sin él, el grid la
          estira a la altura de la izquierda y no hay nada que fijar. */}
      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[1fr_400px]">
        {/* Secciones separadas por un borde superior de 1px, no por tarjetas: el handoff (§3)
            deja el contenido sobre la página y reserva la superficie plata para el panel de
            reserva y las tarjetas de apoyo. */}
        <div className="flex flex-col gap-7">
          <VehicleHeader vehicle={vehicle} />

          {vehicle.description && (
            <p className="border-t border-border pt-6 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">
              {vehicle.description}
            </p>
          )}

          {/* Un solo bloque de confianza: quién es el dueño y qué verificamos de él van juntos,
              porque es una sola pregunta del arrendatario, no dos. */}
          <section className="flex flex-col gap-4.5 border-t border-border pt-6">
            <h2 className="font-display text-[26px]">
              Quién renta este vehículo
            </h2>
            <div className="surface flex flex-col gap-4 p-4.5">
              <HostCard host={vehicle.host} />
              <div className="border-t border-border pt-4">
                <TrustBadges verification={vehicle.verification} />
              </div>
              {viewerId && viewerId !== vehicle.host.id && (
                <div className="flex justify-end">
                  <ReportButton targetType="vehicle" targetId={vehicle.id} />
                </div>
              )}
            </div>
          </section>

          <VehicleFeatures features={vehicle.features} />
          <BookingPolicies />
        </div>

        {/* Sticky: la columna de contenido mide ~1300px, así que sin esto el precio y el botón
            de reservar desaparecen en cuanto el usuario baja a leer características o reglas.
            `top-24` deja hueco para el header, que también es sticky. */}
        <div className="flex flex-col gap-3 lg:sticky lg:top-24">
          {error && ERROR_MESSAGES[error] && (
            <p className="rounded-lg bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
              {ERROR_MESSAGES[error]}
            </p>
          )}
          <BookingDatePicker
            vehicleId={vehicle.id}
            dailyPriceCents={vehicle.dailyPriceCents}
            currency={vehicle.currency}
            pickupZone={vehicle.zone}
            unavailableDates={unavailableDates}
          />
        </div>
      </div>
    </div>
  );
}
