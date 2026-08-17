import { Menu } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { requireAdmin } from "@/server/auth/guards";

// "Reportes" va primero: es lo único del panel con un plazo externo encima (24 h, guideline 1.2 de
// la App Store), así que es lo que el admin tiene que ver al entrar.
const LINKS = [
  { href: "/admin/reportes", label: "Reportes" },
  { href: "/admin/verificaciones", label: "Verificaciones" },
  { href: "/admin/vehiculos", label: "Vehículos" },
];

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "/";

  return (
    // Sidebar oscuro de 230px y contenido sobre `bg-page-admin` (handoff §7). El panel de admin
    // es la única pantalla del diseño con navegación oscura permanente: separa de un vistazo la
    // herramienta interna del sitio público.
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-57.5 shrink-0 flex-col gap-8 bg-ink px-5 py-7 text-[#f7f8f9] lg:flex">
        <span className="font-display text-[24px] leading-none">
          Renta de Vehículos{" "}
          <span className="font-mono text-[11px] tracking-[0.14em] text-[#9aa3a9] uppercase">
            Admin
          </span>
        </span>

        <nav className="flex flex-col gap-1.5 text-[15px]">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={
                pathname.startsWith(link.href)
                  ? "rounded-[9px] bg-ink-2 px-4 py-2.75"
                  : "rounded-[9px] px-4 py-2.75 text-[#b7bec3] transition-colors hover:bg-ink-2/60 hover:text-[#f7f8f9]"
              }
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col bg-[image:var(--gradient-page-admin)]">
        <header className="flex items-center justify-between border-b border-border px-8 py-4.5">
          <span className="font-display text-[22px] lg:hidden">
            Renta de Vehículos · Admin
          </span>
          <span className="hidden text-sm text-muted-foreground lg:block">
            Panel de operación
          </span>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="size-5" />
                <span className="sr-only">Abrir menú</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle className="font-display text-[24px] font-normal">
                  Admin
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4">
                {LINKS.map((link) => (
                  <SheetClose asChild key={link.href}>
                    <Link
                      href={link.href}
                      className="rounded-md px-3 py-2.5 text-[15px] text-foreground hover:bg-foreground/5"
                    >
                      {link.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </header>
        <main className="flex flex-1 flex-col p-8">{children}</main>
      </div>
    </div>
  );
}
