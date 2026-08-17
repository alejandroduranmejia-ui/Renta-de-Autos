import type { Metadata } from "next";
import {
  HABEAS_DATA_EMAIL,
  LEGAL_VIGENCIA,
  OPERADOR,
  SUPPORT_EMAIL,
} from "@/lib/legal";

export const metadata: Metadata = {
  title: "Política de Tratamiento de la Información",
  description:
    "Qué datos personales tratamos, con qué finalidad, con quién los compartimos y cómo ejercer tus derechos de habeas data.",
};

// BORRADOR — REQUIERE REVISIÓN DE UN ABOGADO COLOMBIANO ANTES DE PUBLICAR.
//
// En Colombia esto no es una "política de privacidad" de redacción libre: es una **Política de
// Tratamiento de la Información** cuyo contenido mínimo está tasado en el artículo 13 del Decreto
// 1377 de 2013. Los seis numerales que la norma exige están todos aquí, en este orden:
//
//   1. identificación del Responsable (§1)      4. área responsable de PQR (§8)
//   2. tratamiento y finalidad (§2 y §3)        5. procedimiento para ejercer derechos (§8)
//   3. derechos del Titular (§7)                6. vigencia (§11)
//
// Además cubre tres cosas que la Ley 1581 de 2012 exige aparte y que se olvidan con frecuencia:
// autorización previa, expresa e informada (§4); tratamiento de datos sensibles (§5); y
// autorización para la transferencia internacional, porque toda nuestra infraestructura está fuera
// del país (§6, art. 26).
//
// El doble propósito importa: este mismo documento es la política de privacidad que exige la
// guideline 5.1.1 de la App Store, y el revisor comprueba que lo que dice coincida con las
// "nutrition labels" y con los permisos que la app pide. Por eso §9 enumera los permisos y dice
// expresamente cuáles NO pedimos.
//
// Regla de mantenimiento: si cambia `deleteAccountCore` o se recoge un dato nuevo, este archivo
// cambia en el mismo commit. Prometer aquí algo que el código no hace es peor que no prometer nada.

export default function PrivacidadPage() {
  return (
    <>
      <h1 className="font-display text-[34px]">
        Política de Tratamiento de la Información
      </h1>
      <p className="text-sm text-muted-foreground">
        Vigente desde el {LEGAL_VIGENCIA} · Ley 1581 de 2012 y Decreto 1377 de
        2013
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <p>
        {OPERADOR.razonSocial}, {OPERADOR.nit}, con domicilio en{" "}
        {OPERADOR.domicilio} y dirección en {OPERADOR.direccion}. Correo:{" "}
        <a
          href={`mailto:${HABEAS_DATA_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {HABEAS_DATA_EMAIL}
        </a>
        . Teléfono: {OPERADOR.telefono}.
      </p>

      <h2>2. Datos que tratamos</h2>
      <ul>
        <li>
          <strong>De identificación y contacto:</strong> nombre, correo
          electrónico y, si los suministras, teléfono y foto de perfil. Si
          ingresas con Apple o con Google recibimos el identificador de esa
          cuenta y el correo asociado, que en el caso de Apple puede ser una
          dirección de reenvío privado.
        </li>
        <li>
          <strong>Documentos de identidad:</strong> la imagen de tu cédula de
          ciudadanía o extranjería, o de tu licencia de conducción, que subes
          para verificarte.
        </li>
        <li>
          <strong>Del vehículo:</strong> tarjeta de propiedad, SOAT, revisión
          técnico-mecánica y fotografías de la publicación.
        </li>
        <li>
          <strong>De la operación:</strong> reservas, fechas, valores e
          identificadores de pago.{" "}
          <strong>No almacenamos el número de tu tarjeta</strong>: el pago lo
          procesa directamente Stripe.
        </li>
        <li>
          <strong>De comunicación:</strong> el contenido del chat entre
          anfitrión y arrendatario de una reserva.
        </li>
        <li>
          <strong>Técnicos:</strong> informes de error y diagnóstico.
        </li>
      </ul>

      <h2>3. Finalidades</h2>
      <ul>
        <li>Crear y administrar tu cuenta y verificar tu identidad.</li>
        <li>
          Permitir la publicación de vehículos, la celebración de reservas y la
          comunicación entre las partes.
        </li>
        <li>Procesar pagos, depósitos en garantía y desembolsos.</li>
        <li>
          Prevenir el fraude, moderar el contenido y hacer cumplir las normas de
          la comunidad.
        </li>
        <li>
          Atender peticiones, quejas y reclamos, y cumplir obligaciones legales,
          contables y tributarias.
        </li>
      </ul>
      <p>
        No usamos tus datos para publicidad de terceros, no los vendemos y no
        los cedemos con fines comerciales.
      </p>

      <h2>4. Autorización</h2>
      <p>
        Al crear tu cuenta otorgas autorización previa, expresa e informada para
        tratar tus datos con las finalidades del numeral 3. Puedes revocarla en
        cualquier momento conforme al numeral 8, salvo que exista un deber legal
        o contractual que nos obligue a conservar determinada información.
      </p>

      <h2>5. Datos sensibles y de menores</h2>
      <p>
        La imagen de tu documento de identidad puede contener datos sensibles en
        los términos del artículo 5 de la Ley 1581 de 2012.{" "}
        <strong>No estás obligado a autorizar su tratamiento</strong>, pero sin
        esa verificación no es posible publicar un vehículo ni tomarlo en
        arrendamiento, porque es la garantía que la otra parte necesita.
      </p>
      <p>
        Estos documentos se almacenan en un repositorio privado, nunca accesible
        públicamente. Solo un administrador puede consultarlos, mediante un
        enlace que caduca a los sesenta (60) segundos, y cada consulta queda
        registrada en nuestro log de auditoría.
      </p>
      <p>
        La plataforma es exclusivamente para mayores de edad y no recolectamos
        datos de niñas, niños ni adolescentes.
      </p>

      <h2>6. Encargados y transferencia internacional</h2>
      <p>
        Nos apoyamos en los siguientes encargados del tratamiento:{" "}
        <strong>Supabase</strong> (base de datos, autenticación y
        almacenamiento), <strong>Stripe</strong> (procesamiento de pagos),{" "}
        <strong>Resend</strong> (correo transaccional) y <strong>Sentry</strong>{" "}
        (reportes de error).
      </p>
      <p>
        <strong>
          La infraestructura de estos proveedores está ubicada fuera de
          Colombia.
        </strong>{" "}
        Al aceptar esta política autorizas expresamente la transferencia y
        transmisión internacional de tus datos a esos encargados, en los
        términos del artículo 26 de la Ley 1581 de 2012, con el único fin de
        prestarte el servicio. Exigimos a cada uno estándares de seguridad
        equivalentes a los que aplicamos nosotros.
      </p>
      <p>
        Con la otra parte de una reserva compartimos lo mínimo necesario para
        que funcione: tu nombre, tu foto de perfil y los mensajes que escribes.{" "}
        <strong>Nunca tus documentos de identidad.</strong>
      </p>

      <h2>7. Tus derechos como titular</h2>
      <ul>
        <li>Conocer, actualizar y rectificar tus datos.</li>
        <li>Solicitar prueba de la autorización que otorgaste.</li>
        <li>Ser informado sobre el uso que damos a tus datos.</li>
        <li>
          Revocar la autorización y solicitar la supresión de tus datos, cuando
          no exista un deber legal o contractual de conservarlos.
        </li>
        <li>Acceder de forma gratuita a los datos que tratamos sobre ti.</li>
        <li>
          Presentar quejas ante la{" "}
          <strong>Superintendencia de Industria y Comercio</strong>, autoridad
          de protección de datos personales en Colombia.
        </li>
      </ul>

      <h2>8. Cómo ejercer tus derechos</h2>
      <p>
        Escribe a{" "}
        <a
          href={`mailto:${HABEAS_DATA_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {HABEAS_DATA_EMAIL}
        </a>
        , canal del área de Protección de Datos, indicando tu nombre, tu
        documento y la solicitud concreta. Los plazos son los de los artículos
        14 y 15 de la Ley 1581 de 2012:
      </p>
      <ul>
        <li>
          <strong>Consultas:</strong> respuesta en máximo diez (10) días
          hábiles, prorrogables por cinco (5) más.
        </li>
        <li>
          <strong>Reclamos:</strong> respuesta en máximo quince (15) días
          hábiles, prorrogables por ocho (8) más.
        </li>
      </ul>

      <h2>9. Permisos que pide la aplicación</h2>
      <p>
        <strong>Cámara y fotos:</strong> únicamente para que tomes o elijas las
        fotografías de tu vehículo y la imagen de tu documento. No accedemos a
        tu galería por nuestra cuenta ni en segundo plano.
      </p>
      <p>
        La aplicación <strong>no solicita tu ubicación</strong>, no te rastrea a
        través de aplicaciones o sitios de terceros y no muestra publicidad.
      </p>

      <h2>10. Qué ocurre cuando eliminas tu cuenta</h2>
      <p>
        Puedes eliminar tu cuenta desde <strong>Tu cuenta</strong>, sin pasar
        por soporte. Al hacerlo:
      </p>
      <ul>
        <li>
          <strong>Se eliminan</strong> los archivos y registros de tus
          documentos de identidad, y los documentos y fotografías de tus
          vehículos.
        </li>
        <li>
          <strong>Se despublican</strong> tus vehículos.
        </li>
        <li>
          <strong>Se borra el contenido</strong> de los mensajes que enviaste.
        </li>
        <li>
          <strong>Se anonimiza tu perfil</strong>: se sustituyen nombre, correo,
          teléfono y foto.
        </li>
        <li>
          <strong>Se conservan</strong> los registros de reservas y pagos ya
          realizados, desvinculados de tus datos personales, porque las normas
          contables y tributarias obligan a conservarlos y porque Stripe también
          los conserva por su parte.
        </li>
      </ul>
      <p>
        Si tienes una reserva en curso no podrás eliminar la cuenta hasta que
        termine o se cancele: hay otra persona que depende de poder coordinar
        contigo la entrega o la devolución del vehículo.
      </p>

      <h2>11. Vigencia</h2>
      <p>
        Esta política rige desde el {LEGAL_VIGENCIA}. Las bases de datos se
        conservarán mientras exista la relación con el titular y, después,
        durante los términos de conservación que impongan las normas contables,
        tributarias y de prescripción de acciones. Cualquier modificación se
        comunicará por correo electrónico y dentro de la aplicación con al menos
        quince (15) días de anticipación.
      </p>
      <p className="text-sm">
        Para asuntos distintos de datos personales, escríbenos a{" "}
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          {SUPPORT_EMAIL}
        </a>
        .
      </p>
    </>
  );
}
