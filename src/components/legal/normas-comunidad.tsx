import {
  HABEAS_DATA_EMAIL,
  SUPPORT_EMAIL,
  SUPPORT_RESPONSE_HOURS,
} from "@/lib/legal";

// Las normas de la comunidad viven en su propio componente, y no sueltas dentro de la página de
// términos, por dos razones:
//
//   1. Son un documento con exigencias propias. La guideline 1.2 de la App Store pide literalmente
//      un EULA donde el usuario acepte que **no hay tolerancia** con el contenido objetable ni con
//      los usuarios abusivos, y que exista un mecanismo para reportar y bloquear. Apple busca esa
//      declaración; borrarla es rechazo.
//   2. La página de términos ya roza el límite de 300 líneas de CLAUDE.md, y este bloque es la
//      unidad que se separa sin partir el hilo del contrato.
//
// Nada de esto es decorativo: cada promesa de "cómo lo hacemos cumplir" corresponde a código que
// existe (`src/lib/moderation/filter.ts`, `src/server/moderation/*`, `/admin/reportes`). Si alguna
// deja de ser cierta, este texto cambia en el mismo commit.

export function NormasComunidad() {
  return (
    <>
      <h2 id="normas">12. Normas de la comunidad: tolerancia cero</h2>
      <p>
        <strong>
          No toleramos ningún contenido objetable ni ningún comportamiento
          abusivo.
        </strong>{" "}
        Al usar la plataforma te obligas a no publicar, enviar ni compartir:
      </p>
      <ul>
        <li>Insultos, acoso, amenazas o incitación a la violencia.</li>
        <li>Contenido sexual explícito o solicitud de servicios sexuales.</li>
        <li>
          Discurso de odio contra una persona o un grupo por su origen étnico o
          nacional, religión, sexo, orientación sexual, identidad de género,
          discapacidad, opinión política o filosófica.
        </li>
        <li>
          Contenido fraudulento o engañoso, y la suplantación de la identidad de
          otra persona.
        </li>
        <li>Spam, publicidad ajena o enlaces maliciosos.</li>
        <li>
          Datos personales de terceros sin su autorización previa, expresa e
          informada.
        </li>
        <li>
          Propuestas para sacar el pago fuera de la plataforma. Es la vía
          habitual de la estafa: te deja sin depósito en garantía, sin
          comprobante de la operación y sin posibilidad de que mediemos.
        </li>
      </ul>

      <h2 id="cumplimiento">13. Cómo hacemos cumplir estas normas</h2>
      <ul>
        <li>
          <strong>Filtramos</strong> automáticamente el texto de las
          publicaciones y de los mensajes. El que incumple estas normas se
          rechaza antes de guardarse.
        </li>
        <li>
          <strong>Puedes reportar</strong> cualquier publicación, mensaje o
          perfil desde el propio contenido, sin salir de donde estás.
        </li>
        <li>
          <strong>Puedes bloquear</strong> a cualquier persona. Dejarán de verse
          las publicaciones el uno al otro y no podrán escribirse. Surte efecto
          de inmediato, sin esperar nuestra respuesta.
        </li>
        <li>
          <strong>
            Revisamos cada reporte en menos de {SUPPORT_RESPONSE_HOURS} horas.
          </strong>{" "}
          Si confirmamos el incumplimiento retiramos el contenido y podemos
          suspender la cuenta responsable.
        </li>
      </ul>
      <p>
        Una suspensión te impide publicar, reservar y escribir, pero conservas
        el acceso a tu cuenta para consultar tu información, presentar tu
        descargo y, si así lo decides, eliminarla. Toda suspensión es revisable:
        si consideras que nos equivocamos, escríbenos a{" "}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {SUPPORT_EMAIL}
        </a>{" "}
        y te responderemos dentro de los quince (15) días hábiles siguientes.
        Para asuntos exclusivamente de datos personales el canal es{" "}
        <a
          href={`mailto:${HABEAS_DATA_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {HABEAS_DATA_EMAIL}
        </a>
        .
      </p>
    </>
  );
}
