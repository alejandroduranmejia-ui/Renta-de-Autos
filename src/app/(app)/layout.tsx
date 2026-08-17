import { headers } from "next/headers";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { ScrollReveal } from "@/components/motion/scroll-reveal";
import { requireUser } from "@/server/auth/guards";

const SIDEBAR_LINKS = [
  { href: "/mis-reservas", label: "Mis reservas" },
  { href: "/mis-vehiculos", label: "Mis vehículos" },
  { href: "/verificacion", label: "Verificación" },
  // Ahí viven el borrado de cuenta (guideline 5.1.1(v)), los bloqueos y el contacto de soporte.
  // Si no está en la navegación, el revisor de la App Store no lo encuentra.
  { href: "/cuenta", label: "Tu cuenta" },
];

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireUser();
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "/";

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Sidebar de 260px con borde derecho e ítem activo en `ink` con radio 10 (handoff §6). */}
        <aside className="hidden w-65 shrink-0 border-r border-border px-6 py-8 lg:block">
          <nav className="flex flex-col gap-2 text-[15px]">
            {SIDEBAR_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={
                  pathname.startsWith(link.href)
                    ? "rounded-md bg-ink px-4 py-3 text-[#f7f8f9] dark:bg-foreground dark:text-background"
                    : "rounded-md px-4 py-3 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground"
                }
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Tarjeta de estado en `success-bg` al pie del menú, como en el handoff. */}
          <div className="mt-5 flex flex-col gap-2 rounded-lg bg-success-bg p-4.5">
            <span className="text-[15px] font-bold text-success-strong">
              Verificación
            </span>
            <p className="text-sm leading-relaxed text-success">
              Identidad y documentos se revisan antes de que puedas publicar o
              reservar.
            </p>
          </div>
        </aside>

        <main className="flex flex-1 flex-col px-6 py-8 md:px-10">
          {children}
        </main>
      </div>
      <ScrollReveal />
    </div>
  );
}
