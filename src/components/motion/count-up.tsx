"use client";

import { useEffect, useRef, useState } from "react";

const DURATION_MS = 1100;

const formatter = new Intl.NumberFormat("es-MX");

/**
 * Cifra que sube desde 0 al entrar en pantalla (handoff §Contadores): easing `1-(1-p)³` en
 * 1100 ms y formato es-MX.
 *
 * El valor final se renderiza en el HTML del servidor y solo se sustituye cuando la animación
 * arranca de verdad, así que sin JS —o con `prefers-reduced-motion`— se lee el número correcto
 * en vez de un 0 congelado.
 */
export function CountUp({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return;

    let frame = 0;
    let start = 0;

    const step = (now: number) => {
      if (start === 0) start = now;
      const p = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - (1 - p) ** 3;
      setShown(Math.round(value * eased));
      if (p < 1) frame = requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setShown(0);
        frame = requestAnimationFrame(step);
      },
      { threshold: 0 },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatter.format(shown)}
      {suffix}
    </span>
  );
}
