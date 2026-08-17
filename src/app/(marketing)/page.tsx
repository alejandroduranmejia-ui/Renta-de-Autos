import Image from "next/image";
import Link from "next/link";
import { VerifiedPulseCard } from "@/components/marketing/verified-pulse-card";
import { CountUp } from "@/components/motion/count-up";
import { Button } from "@/components/ui/button";
import { HeroSearch } from "@/components/vehicles/hero-search";
import { VehicleCard } from "@/components/vehicles/vehicle-card";
import { getSession } from "@/server/auth/session";
import { listActiveVehicles, listActiveZones } from "@/server/vehicles/queries";

// Numeral en JetBrains Mono + título 20px/700 + descripción 15px (handoff §1, paso 5).
const STEPS = [
  {
    step: "01 / BUSCA",
    title: "Filtra por fechas y zona",
    description:
      "Solo aparecen vehículos activos, con documentos al día y disponibles en el rango que elegiste.",
  },
  {
    step: "02 / RESERVA",
    title: "Identidad verificada primero",
    description:
      "Nadie publica ni reserva sin verificar identidad y documentos. El precio que ves es el final.",
  },
  {
    step: "03 / COORDINA",
    title: "Chat directo con el dueño",
    description:
      "Acuerdan entrega y devolución por el chat de la reserva, sin intermediarios de por medio.",
  },
];

export default async function HomePage() {
  const session = await getSession();
  const [{ items: featured, total }, zones] = await Promise.all([
    listActiveVehicles({ perPage: 4, viewerId: session?.user.id }),
    listActiveZones(),
  ]);

  const heroPhotoUrl = featured.find((v) => v.photoUrl)?.photoUrl ?? null;

  return (
    <div className="flex flex-1 flex-col">
      {/* ---- Hero (handoff §1, paso 2) ------------------------------------------------ */}
      <section className="shell flex flex-col items-stretch gap-13 pt-14 lg:flex-row lg:items-end lg:pt-18">
        <div className="flex flex-1 flex-col gap-5.5">
          <span className="animate-rise self-start rounded-full border border-border-soft bg-[image:var(--gradient-nav)] px-3.75 py-2 text-xs tracking-[0.1em] text-ink-2 uppercase dark:text-foreground">
            Verificado, local, sin intermediarios
          </span>

          {/* Instrument Serif a 78px con `line-height:.98`. La segunda línea lleva relleno de
              degradado; en móvil baja a 46px para que quepan las dos líneas. */}
          <h1 className="font-display text-[46px] leading-[0.98] tracking-[-0.02em] sm:text-[62px] xl:text-[78px]">
            <span
              className="block animate-rise"
              style={{ animationDelay: "0.08s" }}
            >
              Renta un vehículo,
            </span>
            <span
              className="block animate-rise text-gradient-ink"
              style={{ animationDelay: "0.16s" }}
            >
              o pon el tuyo a rentar.
            </span>
          </h1>

          <p
            className="max-w-[520px] animate-rise text-[19px] leading-relaxed text-muted-foreground"
            style={{ animationDelay: "0.26s" }}
          >
            Un marketplace local entre personas que se conocen — identidad y
            documentos verificados antes de publicar o reservar.
          </p>

          <dl
            className="flex animate-rise flex-wrap gap-x-10 gap-y-5 pt-1.5"
            style={{ animationDelay: "0.34s" }}
          >
            {/* Las tres cifras son datos reales de la base, no promesas: cuántos vehículos hay
                publicados, en cuántas zonas, y el cero que define al producto. */}
            <div className="flex flex-col gap-1">
              <dd className="font-display text-[38px] leading-none">
                <CountUp value={total} />
              </dd>
              <dt className="eyebrow">vehículos publicados</dt>
            </div>
            <div className="flex flex-col gap-1">
              <dd className="font-display text-[38px] leading-none">
                <CountUp value={zones.length} />
              </dd>
              <dt className="eyebrow">zonas de la ciudad</dt>
            </div>
            <div className="flex flex-col gap-1">
              <dd className="font-display text-[38px] leading-none">
                <CountUp value={0} />
              </dd>
              <dt className="eyebrow">intermediarios</dt>
            </div>
          </dl>
        </div>

        <div
          className="relative w-full animate-land lg:w-[560px]"
          style={{ animationDelay: "0.1s" }}
        >
          <div className="h-[260px] overflow-hidden rounded-2xl shadow-photo sm:h-[352px]">
            {heroPhotoUrl ? (
              <Image
                src={heroPhotoUrl}
                alt=""
                width={1120}
                height={704}
                priority
                className="size-full animate-zoom object-cover"
              />
            ) : (
              <div className="surface-photo size-full" />
            )}
          </div>
          <VerifiedPulseCard />
        </div>
      </section>

      {/* ---- Buscador (handoff §1, paso 3) -------------------------------------------- */}
      <section
        className="shell animate-land pt-16 lg:pt-14"
        style={{ animationDelay: "0.42s" }}
      >
        <HeroSearch zones={zones} />
      </section>

      {/* ---- Catálogo (handoff §1, paso 4) -------------------------------------------- */}
      {featured.length > 0 && (
        <section className="shell pt-16">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 data-reveal className="font-display text-[32px] sm:text-[42px]">
              Disponibles esta semana
            </h2>
            <Link
              href="/vehiculos"
              data-reveal
              className="text-[15px] text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver los {total} vehículos →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 pt-6.5 sm:grid-cols-2 xl:grid-cols-4">
            {featured.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        </section>
      )}

      {/* ---- Cómo funciona (handoff §1, paso 5) --------------------------------------- */}
      <section className="shell relative pt-18">
        <div
          aria-hidden
          data-reveal="rule"
          className="rule-brand absolute inset-x-6 top-18 h-0.5 md:inset-x-12 xl:inset-x-16"
        />
        <div className="grid grid-cols-1 gap-9.5 pt-5.5 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.step} data-reveal className="flex flex-col gap-2">
              <span className="font-mono text-xs text-silver-600 dark:text-text-muted">
                {step.step}
              </span>
              <h3 className="text-xl font-bold">{step.title}</h3>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ---- Llamada al dueño (handoff §1, paso 6) ------------------------------------ */}
      <section className="shell pt-18 pb-6">
        <div
          data-reveal
          className="surface-dark flex flex-col items-start justify-between gap-10 p-9 sm:p-13 lg:flex-row lg:items-center"
        >
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-[32px] leading-[1.05] sm:text-[44px]">
              Tu vehículo puede
              <br />
              pagar su propio seguro.
            </h2>
            <p className="max-w-[460px] text-[17px] text-[#b7bec3]">
              Publícalo gratis, define tus días disponibles y decide tu precio.
              Cobras por transferencia directa, sin comisiones ocultas.
            </p>
          </div>
          <Button variant="light" size="xl" asChild>
            <Link href="/publica-tu-vehiculo">Publicar mi vehículo</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
