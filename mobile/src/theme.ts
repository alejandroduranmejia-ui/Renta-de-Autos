// Tokens de diseño de la app, espejo de `src/app/globals.css` de la web.
//
// Se redeclaran porque React Native no tiene CSS ni variables de CSS, no porque sean otro sistema:
// los valores son literalmente los mismos, y si la web cambia un token, este archivo cambia con
// ella. Es el único sitio de la app donde puede aparecer un color en crudo — la regla de CLAUDE.md
// "sin hex ni px crudos en componentes" aplica igual aquí.

/** Forma de una paleta. Se declara explícitamente para que la clara y la oscura sean el MISMO
 *  tipo: con `as const` a secas, TypeScript infiere literales ("#0071e3") y la oscura deja de ser
 *  asignable donde se espera la clara. */
export type Paleta = {
  primario: string;
  fondo: string;
  superficie: string;
  borde: string;
  apagado: string;
  texto: string;
  textoApagado: string;
  destructivo: string;
  exito: string;
};

export const colores: Record<"claro" | "oscuro", Paleta> = {
  claro: {
    primario: "#0071e3",
    fondo: "#ffffff",
    superficie: "#ffffff",
    borde: "#e4e4e7",
    apagado: "#f5f5f7",
    texto: "#1d1d1f",
    textoApagado: "#6e6e73",
    destructivo: "#d70015",
    exito: "#1d7a46",
  },
  oscuro: {
    primario: "#2997ff",
    fondo: "#000000",
    superficie: "#1c1c1e",
    borde: "#424245",
    apagado: "#1c1c1e",
    texto: "#f5f5f7",
    textoApagado: "#86868b",
    destructivo: "#ff453a",
    exito: "#30d158",
  },
};

/** Base 4, igual que la web. Sin valores arbitrarios en los componentes. */
export const espaciado = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** 12 inputs y botones, 20 tarjetas, 9999 avatares — mismos radios que la web. */
export const radio = {
  control: 12,
  tarjeta: 20,
  redondo: 9999,
} as const;

export const tipografia = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 20,
  xl: 24,
  display: 32,
} as const;
