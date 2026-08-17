import { ShieldCheck } from "lucide-react";

/**
 * La tarjeta flotante que el handoff monta sobre la foto del hero (§1, paso 2): anillos de señal
 * pulsantes, un icono, dos líneas de texto y dos indicadores que destellan.
 *
 * El prototipo la usa para anunciar la apertura digital del auto («Auto abierto»). Esta app no
 * tiene esa función, así que la pieza conserva la composición y los loops pero cuenta lo que sí
 * es cierto aquí: que la identidad y los documentos se verifican antes de reservar. El adorno se
 * queda; la promesa falsa, no.
 */
export function VerifiedPulseCard() {
  return (
    <div className="surface absolute bottom-[-26px] left-[-28px] flex w-[300px] max-w-[86%] items-center gap-3.5 rounded-xl p-4.5">
      <div className="relative flex size-11.5 shrink-0 items-center justify-center">
        <span
          aria-hidden
          className="absolute inset-0 rounded-full border-[1.5px] border-silver-500 animate-pulse-ring"
        />
        <span
          aria-hidden
          className="absolute inset-0 rounded-full border-[1.5px] border-silver-500 animate-pulse-ring"
          style={{ animationDelay: "0.5s" }}
        />
        <ShieldCheck className="size-6 text-ink-2 dark:text-foreground" />
      </div>

      <div className="flex flex-1 flex-col gap-0.75">
        <span className="eyebrow">Antes de reservar</span>
        <span className="text-[17px] font-bold animate-ok">
          Identidad verificada
        </span>
      </div>

      <div aria-hidden className="flex gap-1">
        <span className="h-4 w-2.25 rounded-[3px] bg-silver-300 animate-flash" />
        <span className="h-4 w-2.25 rounded-[3px] bg-silver-300 animate-flash" />
      </div>
    </div>
  );
}
