// Identidad del operador y canales de contacto. Un solo sitio, porque cuatro normas distintas
// exigen publicar esto mismo y una incoherencia entre ellas es un hallazgo en cualquier revisión:
//
//   * Ley 1480 de 2011 (Estatuto del Consumidor), art. 50 — todo proveedor de comercio electrónico
//     debe informar su identidad, NIT y dirección de forma cierta, suficiente y accesible.
//   * Ley 1581 de 2012 y Decreto 1377 de 2013, art. 13 — la política de tratamiento de datos debe
//     identificar al Responsable con nombre, domicilio, dirección, correo y teléfono.
//   * App Store, guideline 1.2 — contacto del desarrollador publicado dentro de la app.
//   * App Store Connect — datos de soporte de la ficha.
//
// TODO del dueño del producto ANTES de publicar: reemplazar los cuatro marcadores. Publicar una
// razón social o un NIT falsos en comercio electrónico es una infracción sancionable por la SIC, no
// un detalle de maquetación. Y un correo de soporte que rebota es rechazo bajo la guideline 1.2.

export const OPERADOR = {
  razonSocial: "[RAZÓN SOCIAL S.A.S.]",
  nit: "[NIT 900.000.000-0]",
  domicilio: "Bogotá D.C., Colombia",
  direccion: "[Dirección física de notificaciones]",
  telefono: "[+57 601 000 0000]",
} as const;

export const SUPPORT_EMAIL = "soporte@rentadevehiculos.example";

/** Buzón del área responsable de peticiones, consultas y reclamos sobre datos personales
 *  (Decreto 1377 de 2013, art. 13, numeral 4). Puede ser el mismo de soporte, pero se declara
 *  aparte porque la norma exige señalar el área, no solo un correo genérico. */
export const HABEAS_DATA_EMAIL = "datos@rentadevehiculos.example";

/** Plazo que nos comprometemos a cumplir con los reportes de contenido (App Store, guideline 1.2). */
export const SUPPORT_RESPONSE_HOURS = 24;

/** Fecha de entrada en vigencia de los documentos legales — Decreto 1377, art. 13, numeral 6. */
export const LEGAL_VIGENCIA = "9 de agosto de 2026";
