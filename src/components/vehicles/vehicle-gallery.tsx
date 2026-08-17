import { ImageOff } from "lucide-react";
import Image from "next/image";

/**
 * Galería en mosaico del handoff (§3): grid `2fr 1fr 1fr` sobre dos filas de 150px, la primera
 * celda ocupando las dos, y un chip «Ver N fotos» en la última.
 *
 * El mosaico solo se arma con cinco fotos o más, que es para lo que está diseñado. Con menos
 * quedaban huecos vacíos donde el diseño espera una toma, así que ahí se cae a una tira de una
 * o dos celdas —el mismo material, sin agujeros—. En móvil siempre es una foto sola: un mosaico
 * de cinco celdas a 375px de ancho no se lee.
 */
export function VehicleGallery({
  photoUrls,
  alt,
}: {
  photoUrls: string[];
  alt: string;
}) {
  if (photoUrls.length === 0) {
    return (
      <div className="flex h-[clamp(11rem,26vh,16rem)] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong surface-photo text-muted-foreground">
        <ImageOff className="size-6" />
        <span className="text-sm">Este vehículo todavía no tiene fotos</span>
      </div>
    );
  }

  const tiles = photoUrls.slice(0, 5);
  const isMosaic = tiles.length >= 5;

  return (
    <div
      className={
        isMosaic
          ? "grid gap-2.5 sm:grid-cols-[2fr_1fr_1fr] sm:grid-rows-[150px_150px]"
          : "grid gap-2.5 sm:auto-cols-fr sm:grid-flow-col sm:grid-rows-[310px]"
      }
    >
      {tiles.map((url, index) => (
        <div
          key={url}
          className={`group relative overflow-hidden rounded-xl ${
            index === 0
              ? `${isMosaic ? "sm:row-span-2" : ""} h-[240px] sm:h-auto`
              : "hidden h-full sm:block"
          }`}
        >
          <Image
            src={url}
            alt={index === 0 ? alt : ""}
            fill
            priority={index === 0}
            sizes="(max-width: 640px) 100vw, 50vw"
            className="object-cover transition-transform duration-600 ease-brand group-hover:scale-103"
          />
          {/* El chip va en la última celda del mosaico, que es donde el handoff lo coloca. */}
          {index === tiles.length - 1 && photoUrls.length > tiles.length && (
            <span className="surface absolute right-3.5 bottom-3.5 rounded-full px-3.5 py-2 text-[13px] shadow-none">
              Ver {photoUrls.length} fotos
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
