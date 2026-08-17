import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ScrollReveal } from "@/components/motion/scroll-reveal";

export default function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col">{children}</main>
      <SiteFooter />
      {/* Una sola hoja de cliente para toda la sección: la entrada al scroll es una propiedad
          de la página, no de cada bloque (ver scroll-reveal.tsx). */}
      <ScrollReveal />
    </div>
  );
}
