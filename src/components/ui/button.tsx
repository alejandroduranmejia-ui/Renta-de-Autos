import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

// Handoff «Plata pulida»: el botón primario es un degradado plata con brillo interior, y el
// realce de hover es un `translateY(-2px)` con la sombra abierta — no un cambio de color. Los
// botones de contorno del diseño son siempre píldoras (999px), así que `outline` lo es aquí
// también en vez de mantener dos formas para el mismo rol.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-all duration-250 ease-brand outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[image:var(--gradient-btn)] text-white shadow-btn hover:-translate-y-0.5 hover:shadow-btn-hover",
        dark: "bg-[image:var(--gradient-btn-dark)] text-[#f7f8f9] shadow-btn hover:-translate-y-0.5 hover:shadow-btn-hover",
        // Botón claro sobre superficie oscura (CTA de anfitrión, «Desbloquear auto»).
        light:
          "bg-[image:var(--gradient-btn-light)] text-ink hover:-translate-y-0.5 hover:shadow-floating",
        outline:
          "rounded-full border-foreground/85 bg-transparent text-foreground hover:bg-foreground/5",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]",
        ghost: "hover:bg-foreground/5 hover:text-foreground",
        destructive:
          "bg-danger-bg text-danger hover:brightness-97 focus-visible:ring-destructive/20",
        link: "text-foreground underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 gap-1.5 px-4 text-sm",
        xs: "h-7 gap-1 rounded-md px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 rounded-md px-3 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-2 px-5 text-[15px]",
        // La medida del handoff para las llamadas principales: 17px, padding 19/40, radio 14.
        xl: "h-auto gap-2 px-10 py-[19px] text-[17px]",
        pill: "h-auto gap-2 rounded-full px-5 py-2.5 text-sm",
        icon: "size-10",
        "icon-xs": "size-7 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 rounded-md",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
