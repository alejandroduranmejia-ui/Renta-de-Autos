import { Menu } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { initials } from "@/lib/format";
import { signOutAction } from "@/server/auth/actions";
import { getSession } from "@/server/auth/session";

type NavItem = { href: string; label: string };

const GUEST_NAV: NavItem[] = [
  { href: "/vehiculos", label: "Buscar vehículos" },
  { href: "/publica-tu-vehiculo", label: "Publica el tuyo" },
];
const USER_NAV: NavItem[] = [
  { href: "/vehiculos", label: "Buscar vehículos" },
  { href: "/mis-reservas", label: "Mis reservas" },
  { href: "/mis-vehiculos", label: "Mis vehículos" },
  { href: "/verificacion", label: "Verificación" },
];

export async function SiteHeader() {
  const [session, headersList] = await Promise.all([getSession(), headers()]);
  const pathname = headersList.get("x-pathname") ?? "/";
  const navItems = session ? USER_NAV : GUEST_NAV;
  const displayName =
    (session?.user.user_metadata?.full_name as string | undefined) ??
    session?.user.email ??
    "";

  return (
    // Velo `nav-overlay` del handoff sobre el degradado de la página, con desenfoque para que
    // la barra siga legible cuando una foto pasa por debajo al hacer scroll.
    <header className="sticky top-0 z-40 border-b border-border surface-nav backdrop-blur-md">
      <div className="shell flex h-[76px] items-center justify-between gap-8">
        {/* Wordmark en Instrument Serif — el handoff no usa icono junto al nombre: la serif ES
            la marca (§Assets). */}
        <Link
          href="/"
          className="font-display text-[26px] leading-none whitespace-nowrap text-foreground"
        >
          Renta de Vehículos
        </Link>

        <nav className="hidden flex-1 items-center gap-[30px] text-[15px] lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                pathname.startsWith(item.href)
                  ? "font-medium text-foreground"
                  : "text-text-tertiary transition-colors hover:text-foreground"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <ThemeToggle />
          {session ? (
            <>
              {/* Avatar de iniciales en `success-bg` — el diseño identifica a la persona con
                  un círculo, no con el correo completo en la barra. */}
              <Link
                href="/cuenta"
                aria-label={`Tu cuenta (${displayName})`}
                title={displayName}
                className="flex size-9 items-center justify-center rounded-full bg-success-bg text-[13px] font-bold text-success transition-opacity hover:opacity-85"
              >
                {initials(displayName)}
              </Link>
              <form action={signOutAction}>
                <SignOutButton variant="outline" size="sm">
                  Cerrar sesión
                </SignOutButton>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/iniciar-sesion"
                className="text-[15px] text-text-tertiary transition-colors hover:text-foreground"
              >
                Entrar
              </Link>
              <Button variant="dark" size="pill" asChild>
                <Link href="/registro">Crear cuenta</Link>
              </Button>
            </>
          )}
        </div>

        {/* En móvil el interruptor vive fuera del menú lateral: cambiar el tema es una acción de
            un toque, y esconderla tras el menú la haría de tres. */}
        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="size-5" />
                <span className="sr-only">Abrir menú</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle className="font-display text-[26px] font-normal">
                  Renta de Vehículos
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4">
                {navItems.map((item) => (
                  <SheetClose asChild key={item.href}>
                    <Link
                      href={item.href}
                      className="rounded-md px-3 py-2.5 text-[15px] text-foreground hover:bg-foreground/5"
                    >
                      {item.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-2 border-t border-border p-4">
                {session ? (
                  <>
                    <SheetClose asChild>
                      <Button variant="outline" asChild>
                        <Link href="/cuenta">Tu cuenta</Link>
                      </Button>
                    </SheetClose>
                    <form action={signOutAction}>
                      <SignOutButton variant="outline" className="w-full">
                        Cerrar sesión
                      </SignOutButton>
                    </form>
                  </>
                ) : (
                  <>
                    <SheetClose asChild>
                      <Button variant="outline" asChild>
                        <Link href="/iniciar-sesion">Entrar</Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button variant="dark" asChild>
                        <Link href="/registro">Crear cuenta</Link>
                      </Button>
                    </SheetClose>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
