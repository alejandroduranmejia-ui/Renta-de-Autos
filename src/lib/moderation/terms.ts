// Lista de términos que el filtro de ingreso rechaza. Vive separada de `filter.ts` para que
// mantenerla no obligue a tocar la lógica de normalización, que es la parte delicada.
//
// Por qué existe: la guideline 1.2 de la App Store exige "un método para filtrar material
// objetable" en cualquier app con contenido generado por usuarios. Aquí hay tres superficies que
// califican — descripciones de vehículos, chat privado y perfil del anfitrión — y hasta ahora
// ninguna tenía filtro.
//
// Qué NO es esto: un clasificador. Una lista de términos atrapa lo burdo y nada más; el acoso
// escrito con buena ortografía pasa limpio. Por eso el filtro es solo la primera de las cinco
// piezas de la 1.2, y la que de verdad protege es el par reportar/bloquear con un admin que actúa
// (`src/server/moderation/service.ts`). Presentar el filtro como la defensa principal sería
// engañarse.
//
// Los términos se escriben en su forma canónica y en minúsculas, sin acentos: `normalize()` de
// `filter.ts` aplica exactamente la misma transformación a la lista y al texto del usuario, así que
// escribir "coño" o "COÑO" aquí daría igual, pero la forma plana se lee mejor en el diff.

/** Insultos y lenguaje sexual explícito. */
const PROFANIDAD = [
  "puta",
  "puto",
  "pendejo",
  "pendeja",
  "cabron",
  "cabrona",
  "chinga tu madre",
  "chingada",
  "verga",
  "pinche",
  "mamada",
  "culero",
  "gilipollas",
  "cono",
  "polla",
  "follar",
  "coger contigo",
  "mamon",
  "joto",
  "marica",
  "maricon",
  "puta madre",
  "hijo de puta",
  "hija de puta",
];

/** Contenido sexual y solicitud de servicios sexuales — motivo de baja inmediata en la App Store. */
const SEXUAL = [
  "porno",
  "pornografia",
  "sexo por dinero",
  "servicios sexuales",
  "escort",
  "prostituta",
  "prostituto",
  "nudes",
  "desnudos",
  "onlyfans",
];

/** Amenazas y violencia. */
const VIOLENCIA = [
  "te voy a matar",
  "te mato",
  "voy a matarte",
  "te reviento",
  "te parto la cara",
  "hijo de perra",
  "ojala te mueras",
  "te voy a quemar",
];

/** Discurso de odio. La lista es corta a propósito: solo los términos inequívocamente peyorativos. */
const ODIO = [
  "negro de mierda",
  "indio de mierda",
  "sudaca",
  "puto negro",
  "muerte a los",
];

// Señales de estafa propias de un marketplace: sacar la operación de la plataforma es cómo se pierde
// el depósito, la trazabilidad del pago y cualquier posibilidad de mediar una disputa. No es
// "contenido objetable" en el sentido de Apple, pero se rechaza en el mismo punto porque el daño al
// usuario es mayor que el de una grosería.
//
// Ojo con los falsos positivos aquí: "efectivo" a secas es una palabra normal ("el seguro es
// efectivo desde..."), por eso solo entran frases completas.
const FRAUDE = [
  "pagame por fuera",
  "pago por fuera",
  "fuera de la plataforma",
  "fuera de la app",
  "te paso mi cuenta bancaria",
  "transferencia directa",
  "deposito directo a mi cuenta",
  "cancelamos aqui y lo hacemos por fuera",
  "mandame el codigo de verificacion",
  "envia el dinero por western union",
];

export const OBJECTIONABLE_TERMS: readonly string[] = [
  ...PROFANIDAD,
  ...SEXUAL,
  ...VIOLENCIA,
  ...ODIO,
  ...FRAUDE,
];
