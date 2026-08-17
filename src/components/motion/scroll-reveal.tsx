"use client";

import { useEffect } from "react";

const STAGGER_MS = 70;
const STAGGER_ROW_MS = 50;
const FAILSAFE_MS = 2500;

/**
 * Entrada al hacer scroll para todo elemento con `data-reveal`.
 *
 * Se monta una sola vez por página en lugar de envolver cada bloque en un componente cliente:
 * el efecto es una propiedad de la página, no de cada tarjeta, y así el árbol sigue siendo de
 * Server Components salvo esta hoja (CLAUDE.md §Code rules 3).
 *
 * Regla de robustez del handoff, que es la parte que de verdad importa: **solo se oculta lo que
 * está fuera del viewport al cargar**, y un plazo de 2.5 s fuerza la visibilidad de todo. Si el
 * observer no llega a dispararse —JS lento, navegador raro, un fallo nuestro— el contenido
 * aparece igual. Ningún texto puede quedarse invisible por culpa de una animación.
 */
export function ScrollReveal() {
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) return;

    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    if (nodes.length === 0) return;

    // El escalonado se cuenta entre hermanos, no sobre la lista global: si no, el décimo bloque
    // de la página arrancaría con 700 ms de retraso y se leería como una carga rota.
    const indexInGroup = new Map<HTMLElement, number>();
    const seen = new Map<Element, number>();
    for (const node of nodes) {
      const parent = node.parentElement ?? document.body;
      const next = seen.get(parent) ?? 0;
      indexInGroup.set(node, next);
      seen.set(parent, next + 1);
    }

    const hidden = new Set<HTMLElement>();
    for (const node of nodes) {
      const box = node.getBoundingClientRect();
      const offscreen = box.top > window.innerHeight || box.bottom < 0;
      if (offscreen) {
        node.classList.add("reveal-pending");
        hidden.add(node);
      }
    }

    const show = (node: HTMLElement) => {
      if (!hidden.has(node)) return;
      const step = node.dataset.reveal === "row" ? STAGGER_ROW_MS : STAGGER_MS;
      const delay = (indexInGroup.get(node) ?? 0) * step;
      node.style.transitionDelay = `${delay}ms`;
      node.classList.remove("reveal-pending");
      hidden.delete(node);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          show(entry.target as HTMLElement);
          observer.unobserve(entry.target);
        }
      },
      // El margen ancho hace que el bloque ya esté entrando cuando el usuario llega a él, en
      // vez de verlo aparecer bajo sus ojos.
      { threshold: 0, rootMargin: "200px 700px" },
    );

    for (const node of hidden) observer.observe(node);

    const failsafe = window.setTimeout(() => {
      for (const node of Array.from(hidden)) show(node);
    }, FAILSAFE_MS);

    return () => {
      observer.disconnect();
      window.clearTimeout(failsafe);
    };
  }, []);

  return null;
}
