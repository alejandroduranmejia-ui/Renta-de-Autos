import { describe, expect, it } from "vitest";
import {
  findObjectionableTerm,
  normalizeForModeration,
} from "@/lib/moderation/filter";

// El filtro de ingreso de la guideline 1.2. Lo que se prueba aquí son las dos formas de fallar que
// tiene un filtro de términos, y las dos importan por igual:
//
//   * dejar pasar lo que debía atrapar (evasión) — vuelve el filtro decorativo ante la App Store;
//   * atrapar lo que debía dejar pasar (falso positivo) — le impide a un usuario legítimo escribir
//     su anuncio, y eso lo descubre él, no nosotros.

describe("normalizeForModeration", () => {
  it("quita acentos, mayúsculas y repeticiones", () => {
    expect(normalizeForModeration("PÚÚÚTA")).toBe("puta");
  });

  it("traduce leet antes de colapsar, para que p00rn llegue a porn", () => {
    expect(normalizeForModeration("p00rn")).toBe("porn");
  });
});

describe("findObjectionableTerm", () => {
  it("deja pasar un texto normal de anuncio", () => {
    expect(
      findObjectionableTerm(
        "Camioneta familiar en excelente estado, seguro vigente y llantas nuevas. " +
          "Entrego en el aeropuerto sin costo.",
      ),
    ).toBeNull();
  });

  it("atrapa el término escrito tal cual", () => {
    expect(findObjectionableTerm("eres un pendejo")).toBe("pendejo");
  });

  describe("evasiones", () => {
    // Las cuatro formas reales en que alguien esquiva un `includes()` ingenuo.
    const evasiones = [
      ["mayúsculas", "eres un PENDEJO"],
      ["acentos", "eres un péndejo"],
      ["letras repetidas", "eres un pendeeeejo"],
      ["separadores", "eres un p.e.n.d.e.j.o"],
      ["espacios intercalados", "eres un p e n d e j o"],
      ["leet", "eres un p3nd3j0"],
    ] as const;

    for (const [nombre, texto] of evasiones) {
      it(`atrapa la evasión por ${nombre}`, () => {
        expect(findObjectionableTerm(texto)).toBe("pendejo");
      });
    }
  });

  describe("falsos positivos", () => {
    // Éste es el bug clásico del filtro ingenuo: "puta" dentro de "disputa". Si estas dos fallan,
    // el filtro le rompe el anuncio a un usuario honesto.
    const inocentes = [
      "en caso de disputa se resuelve por la plataforma",
      "el vehículo tiene buena reputación entre los arrendatarios",
      "acepto pago en efectivo al momento de la entrega",
      "el seguro es efectivo desde el primer día",
      "coger el coche en la terminal 2",
    ];

    for (const texto of inocentes) {
      it(`no marca: "${texto}"`, () => {
        expect(findObjectionableTerm(texto)).toBeNull();
      });
    }
  });

  it("atrapa frases de varias palabras aunque vengan pegadas", () => {
    expect(findObjectionableTerm("mejor pagameporfuera y nos ahorramos")).toBe(
      "pagame por fuera",
    );
  });

  it("atrapa la señal de estafa de sacar el pago de la plataforma", () => {
    expect(
      findObjectionableTerm("¿Y si lo hacemos fuera de la plataforma?"),
    ).toBe("fuera de la plataforma");
  });
});
