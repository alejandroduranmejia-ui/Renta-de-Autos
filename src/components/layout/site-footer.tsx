import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/legal";

// Solo rutas que existen de verdad — un footer con enlaces muertos daña más la confianza que no
// tener footer.
const LINKS: { href: string; label: string }[] = [
  { href: "/vehiculos", label: "Vehículos" },
  { href: "/publica-tu-vehiculo", label: "Publica tu vehículo" },
  { href: "/verificacion", label: "Verificación" },
  { href: "/cuenta", label: "Tu cuenta" },
  { href: "/legal/terminos", label: "Términos" },
  { href: "/legal/privacidad", label: "Privacidad" },
];

// El handoff cierra con una sola línea de 14px en `text-muted` (§1, paso 7) en lugar de las tres
// columnas anteriores: después del bloque oscuro de llamada a la acción, un footer denso vuelve a
// pedir atención justo donde el diseño la está soltando.
export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="shell flex flex-col gap-4 py-13 text-sm text-text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} Renta de Vehículos · Soporte:{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="transition-colors hover:text-foreground"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>

        <nav className="flex flex-wrap gap-x-6.5 gap-y-2">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
