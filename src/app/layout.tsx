import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

// Handoff «Plata pulida» (2026-08-16): tres familias, cada una con un trabajo distinto —
// display serif para los titulares, sans para toda la UI, mono para datos y etiquetas técnicas.
// Sustituye al stack del sistema de blueprint.md §7: el diseño es hifi y su peso visual depende
// de Instrument Serif, que no existe en ningún sistema. `display: "swap"` y el subconjunto latino
// mantienen el costo en una sola petición por familia, ya autoalojada por next/font.
const displaySerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

const bodySans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});

const dataMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-data",
});

export const metadata: Metadata = {
  title: "Renta de Vehículos",
  description: "Marketplace de renta de vehículos entre particulares.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // La cookie de modo oscuro se lee server-side para que la clase "dark" ya esté en el HTML de
  // la primera respuesta, antes de que corra cualquier script de cliente (blueprint.md §9, paso 2).
  const cookieStore = await cookies();
  const isDark = cookieStore.get("theme")?.value === "dark";

  return (
    <html
      lang="es"
      className={`h-full antialiased ${displaySerif.variable} ${bodySans.variable} ${dataMono.variable} ${isDark ? "dark" : ""}`}
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
