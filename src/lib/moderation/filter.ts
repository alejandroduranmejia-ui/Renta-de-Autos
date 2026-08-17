import { OBJECTIONABLE_TERMS } from "@/lib/moderation/terms";

// Filtro de contenido en el ingreso — primera de las cinco piezas que la guideline 1.2 de la App
// Store exige para una app con contenido generado por usuarios.
//
// El problema real no es encontrar "puta" en un texto: es encontrarlo cuando el usuario escribe
// "P.U.T.A", "puuuta", "p4t4" o "PÚTA". Un `includes()` sobre el texto crudo no atrapa ninguno de
// los cuatro, así que texto y términos pasan por la MISMA normalización antes de compararse.
//
// Orden de la normalización, y por qué ese orden:
//
//   1. minúsculas               — "PUTA" y "puta" son la misma palabra.
//   2. sin diacríticos          — "pútá" se escribe así justamente para esquivar el filtro.
//   3. leet → letras            — "p4t4" · "c0n0". Va antes de colapsar para que "p00rn" termine
//                                 en "porn" y no en "p0rn".
//   4. colapsar repeticiones    — "puuuuta" → "puta". Va al final porque el paso 3 puede crear
//                                 repeticiones nuevas ("p00rn" → "poorn" → "porn").
//
// Colapsar repeticiones también deforma palabras inocentes ("carro" → "caro", "leer" → "ler"), y
// eso está bien: los términos de la lista sufren la misma deformación, así que la comparación sigue
// siendo justa. Lo único que importa es que ninguna palabra común COLAPSE hacia un término de la
// lista, y ninguna lo hace.

const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
  "!": "i",
  "+": "t",
};

export function normalizeForModeration(text: string): string {
  return (
    text
      .toLowerCase()
      // NFD separa la letra de su acento; U+0300–U+036F son esas marcas combinantes.
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[0134578@$!+]/g, (char) => LEET[char] ?? char)
      .replace(/(.)\1+/g, "$1")
  );
}

// Entre cada letra del término se admite cualquier cantidad de caracteres que no sean letras, para
// que "p.u.t.a", "p u t a" y "p-u-t-a" caigan igual que "puta".
//
// Las dos aserciones de los extremos son lo que evita el clásico falso positivo del filtro ingenuo:
// sin ellas "puta" haría saltar "disputa" y "reputacion", y el usuario se quedaría sin poder
// escribir su mensaje sin entender por qué.
function buildPattern(term: string): RegExp {
  const letters = normalizeForModeration(term)
    .split("")
    .filter((char) => /[a-z0-9]/.test(char))
    .map((char) => char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  return new RegExp(`(?<![a-z])${letters.join("[^a-z]*")}(?![a-z])`, "u");
}

// Se compilan una sola vez al cargar el módulo: son ~60 expresiones y recompilarlas en cada mensaje
// sería el costo dominante de enviar un chat.
const PATTERNS: readonly { term: string; pattern: RegExp }[] =
  OBJECTIONABLE_TERMS.map((term) => ({ term, pattern: buildPattern(term) }));

/**
 * Devuelve el primer término objetable encontrado, o `null` si el texto está limpio.
 *
 * Devuelve el término y no un booleano a propósito: quien llama lo escribe en `audit_log` para que
 * un humano pueda revisar después si el filtro está rechazando de más. Ese término **nunca** se le
 * muestra al usuario — decirle exactamente qué palabra saltó es darle el mapa para esquivar el
 * filtro en el siguiente intento.
 */
export function findObjectionableTerm(text: string): string | null {
  const normalized = normalizeForModeration(text);
  for (const { term, pattern } of PATTERNS) {
    if (pattern.test(normalized)) return term;
  }
  return null;
}
