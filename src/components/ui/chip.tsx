import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

// La píldora del handoff: filtros, características del vehículo, insignias de confianza y
// badges de riesgo del admin son todos la misma forma con distinto relleno. Existe como
// primitiva porque el diseño la usa en las siete pantallas y repetir el borde `border-strong`
// a mano es exactamente donde se desalinean entre sí.
const chipVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-full border border-transparent whitespace-nowrap transition-colors [&>svg]:pointer-events-none [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        outline: "border-border-strong text-muted-foreground",
        active: "border-ink bg-ink text-[#f7f8f9] dark:border-foreground",
        success: "bg-success-bg text-success",
        warn: "bg-warn-bg text-warn",
        danger: "bg-danger-bg text-danger",
        muted: "bg-muted text-muted-foreground",
      },
      size: {
        sm: "px-[11px] py-[5px] text-[13px]",
        default: "px-4 py-[9px] text-sm",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "default",
    },
  },
);

function Chip({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof chipVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="chip"
      data-variant={variant}
      className={cn(chipVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Chip, chipVariants };
