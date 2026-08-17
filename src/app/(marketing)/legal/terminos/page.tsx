import type { Metadata } from "next";
import Link from "next/link";
import { NormasComunidad } from "@/components/legal/normas-comunidad";
import { ObligacionesDeLasPartes } from "@/components/legal/obligaciones-partes";
import { LEGAL_VIGENCIA, OPERADOR, SUPPORT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description:
    "Condiciones de uso de la plataforma de arrendamiento de vehículos entre particulares, conforme a la legislación colombiana.",
};

// BORRADOR — REQUIERE REVISIÓN DE UN ABOGADO COLOMBIANO ANTES DE PUBLICAR.
//
// Redactado desde cero para Colombia. No es una traducción ni una adaptación del clausulado de
// ninguna otra plataforma: copiar un contrato ajeno infringe derechos de autor, y además el
// clausulado típico de un marketplace estadounidense es en varios puntos INEFICAZ aquí. Tres
// divergencias deliberadas frente a ese modelo:
//
//   1. **Sin arbitraje obligatorio ni renuncia a acciones de grupo.** Frente a un consumidor esas
//      cláusulas son abusivas (Ley 1480 de 2011, arts. 42 y 43). Se pacta jurisdicción ordinaria
//      colombiana.
//   2. **Sin exoneración general de responsabilidad.** El art. 43, numeral 1 de la Ley 1480 hace
//      *ineficaces de pleno derecho* las cláusulas que limitan la responsabilidad del proveedor.
//      Lo que sí se puede —y se hace— es delimitar con precisión QUÉ presta cada quien: la
//      plataforma responde por su servicio de intermediación; el estado del vehículo y su
//      conducción son del anfitrión y del arrendatario.
//   3. **Derecho de retracto y reversión del pago.** No existen en el modelo estadounidense y aquí
//      son obligatorios (arts. 47 y 51 de la Ley 1480).
//
// Regla de mantenimiento: cada promesa operativa de este texto corresponde a código que existe. Si
// cambia `createBookingCore`, `deleteAccountCore` o el motor de moderación, este archivo cambia en
// el mismo commit.

export default function TerminosPage() {
  return (
    <>
      <h1 className="font-display text-[34px]">Términos y condiciones</h1>
      <p className="text-sm text-muted-foreground">
        Vigentes desde el {LEGAL_VIGENCIA}
      </p>

      <p>
        Estos términos rigen el uso de la plataforma. Al crear una cuenta
        declaras haberlos leído y los aceptas. Si no estás de acuerdo con
        alguno, no uses la plataforma.
      </p>

      <h2>1. Quién opera esta plataforma</h2>
      <p>
        La plataforma es operada por {OPERADOR.razonSocial}, {OPERADOR.nit}, con
        domicilio en {OPERADOR.domicilio} y dirección de notificaciones en{" "}
        {OPERADOR.direccion}. Puedes contactarnos en{" "}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {SUPPORT_EMAIL}
        </a>{" "}
        o al {OPERADOR.telefono}. Esta información se publica en cumplimiento
        del artículo 50 de la Ley 1480 de 2011.
      </p>

      <h2>2. Qué es esta plataforma y qué no es</h2>
      <p>
        Somos un <strong>intermediario</strong>. Ponemos en contacto a una
        persona que quiere dar en arrendamiento su vehículo con otra que quiere
        tomarlo, y procesamos el pago. El contrato que se celebra es un{" "}
        <strong>arrendamiento de vehículo sin conductor</strong> entre esas dos
        personas, regido por el Código Civil colombiano; nosotros no somos parte
        de él, no somos propietarios de los vehículos y no somos una compañía de
        seguros.
      </p>
      <p>
        Por tratarse de arrendamiento sin conductor,{" "}
        <strong>no se presta un servicio público de transporte</strong> y por
        tanto no se requiere habilitación del Ministerio de Transporte. Esa
        naturaleza depende de que se respete la prohibición del numeral 5.3.
      </p>

      <h2>3. Quién puede usar la plataforma</h2>
      <ul>
        <li>Personas naturales mayores de dieciocho (18) años.</li>
        <li>
          Para tomar un vehículo en arrendamiento, contar con licencia de
          conducción vigente y de la categoría que corresponda al vehículo (Ley
          769 de 2002).
        </li>
        <li>
          Haber superado la verificación de identidad con cédula de ciudadanía o
          de extranjería.
        </li>
      </ul>

      <ObligacionesDeLasPartes />

      <h2>8. Precio, depósito en garantía y comisión</h2>
      <ul>
        <li>
          El pago se procesa a través de Stripe. No almacenamos los datos de tu
          tarjeta.
        </li>
        <li>
          Al reservar se autoriza el valor del arrendamiento más un{" "}
          <strong>depósito en garantía</strong>. El depósito queda{" "}
          <strong>retenido, no cobrado</strong>, y se libera al terminar la
          reserva salvo que exista un reporte de daño.
        </li>
        <li>
          Cobramos una comisión sobre el valor del arrendamiento, que se
          descuenta de lo que recibe el anfitrión y se informa antes de
          confirmar cada reserva. Los valores mostrados incluyen los impuestos
          aplicables.
        </li>
      </ul>

      <h2>9. Derecho de retracto</h2>
      <p>
        Conforme al artículo 47 de la Ley 1480 de 2011, cuentas con{" "}
        <strong>cinco (5) días hábiles</strong> para retractarte de la
        contratación, contados desde que celebraste la reserva.
      </p>
      <p>
        Este derecho aplica{" "}
        <strong>
          siempre que el arrendamiento no haya comenzado a ejecutarse antes de
          esos cinco días
        </strong>
        : si tu reserva inicia antes, la ley excluye el retracto, y aplican las
        reglas de cancelación del numeral 11. Para ejercerlo escríbenos a{" "}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {SUPPORT_EMAIL}
        </a>
        ; resuelto el contrato, te devolvemos el dinero dentro de los treinta
        (30) días calendario siguientes.
      </p>

      <h2>10. Reversión del pago</h2>
      <p>
        Si pagaste con tarjeta de crédito, débito u otro instrumento de pago
        electrónico, puedes solicitar la reversión del pago conforme al artículo
        51 de la Ley 1480 de 2011 y al Decreto 587 de 2016 cuando seas víctima
        de fraude, cuando se trate de una operación no solicitada, cuando el
        servicio no te sea prestado, o cuando lo prestado no corresponda a lo
        contratado.
      </p>
      <p>
        Debes solicitarlo dentro de los cinco (5) días hábiles siguientes a que
        tengas conocimiento del hecho, informándonos a nosotros y al emisor de
        tu medio de pago. La devolución se hará dentro de los quince (15) días
        calendario siguientes.
      </p>

      <h2>11. Cancelaciones</h2>
      <ul>
        <li>
          Mientras la reserva esté pendiente de pago puedes cancelarla sin costo
          desde la aplicación.
        </li>
        <li>
          Una vez confirmada, la cancelación se coordina con la otra parte a
          través del chat de la reserva.
        </li>
        <li>
          Si el anfitrión no entrega el vehículo, tienes derecho a la devolución
          íntegra de lo pagado, sin perjuicio del numeral 10.
        </li>
      </ul>

      <NormasComunidad />

      <h2>14. Responsabilidad de cada quien</h2>
      <p>
        <strong>Nosotros</strong> respondemos por el servicio de intermediación
        que prestamos: que la plataforma funcione, que el pago se procese
        correctamente, que tus datos se traten conforme a la ley y que la
        información que publicamos sea veraz. Sobre ese servicio te amparan la
        garantía legal y las acciones del Estatuto del Consumidor.{" "}
        <strong>
          No limitamos esa responsabilidad: una cláusula que lo hiciera sería
          ineficaz de pleno derecho
        </strong>{" "}
        conforme al artículo 43 de la Ley 1480 de 2011.
      </p>
      <p>
        <strong>El anfitrión</strong> responde por el estado del vehículo, por
        la vigencia de sus documentos y seguros, y por la veracidad de lo que
        publica. <strong>El arrendatario</strong> responde por la conducción,
        por las infracciones que cometa y por los daños que cause durante la
        reserva. Estas obligaciones nacen del contrato de arrendamiento que
        celebran entre ellos y no las asumimos en su lugar.
      </p>

      <h2>15. Peticiones, quejas y reclamos</h2>
      <p>
        Puedes presentar cualquier petición, queja o reclamo en{" "}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {SUPPORT_EMAIL}
        </a>
        . Responderemos dentro de los quince (15) días hábiles siguientes. Si la
        respuesta no te satisface, puedes acudir a la{" "}
        <strong>Superintendencia de Industria y Comercio</strong>, autoridad
        competente en protección al consumidor.
      </p>

      <h2>16. Datos personales</h2>
      <p>
        El tratamiento de tus datos se rige por nuestra{" "}
        <Link
          href="/legal/privacidad"
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          Política de Tratamiento de la Información
        </Link>
        , expedida conforme a la Ley 1581 de 2012 y al Decreto 1377 de 2013.
      </p>

      <h2>17. Eliminación de la cuenta</h2>
      <p>
        Puedes eliminar tu cuenta en cualquier momento desde{" "}
        <strong>Tu cuenta</strong>, sin necesidad de solicitarlo a soporte. Qué
        se elimina y qué se conserva está detallado en la política de
        privacidad.
      </p>

      <h2>18. Modificaciones</h2>
      <p>
        Podemos modificar estos términos. Te avisaremos con al menos quince (15)
        días de anticipación por correo electrónico y dentro de la aplicación.
        Las reservas ya confirmadas se rigen por los términos vigentes al
        momento de confirmarlas.
      </p>

      <h2>19. Ley aplicable y jurisdicción</h2>
      <p>
        Estos términos se rigen por la ley colombiana. Cualquier controversia
        será conocida por los jueces de la República de Colombia.{" "}
        <strong>
          No renuncias a ninguna acción individual ni colectiva, ni pactas
          arbitraje obligatorio:
        </strong>{" "}
        cláusulas de ese tipo frente a un consumidor son abusivas conforme a los
        artículos 42 y 43 de la Ley 1480 de 2011, y no las incluimos.
      </p>
    </>
  );
}
