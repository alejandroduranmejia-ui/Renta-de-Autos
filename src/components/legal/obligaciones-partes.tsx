// Obligaciones de anfitrión y arrendatario, custodia del vehículo y régimen de multas: los
// numerales 4 a 7 de los términos.
//
// Se extraen a su propio componente porque la página de términos superaba las 300 líneas que fija
// CLAUDE.md, regla 1, y éste es el corte que no parte el hilo del contrato: es el bloque que
// describe la relación material con el vehículo, frente al resto del documento, que trata de la
// plataforma y del consumidor.
//
// El numeral 6 es el jurídicamente más cargado de todo el clausulado. La Corte Suprema presume
// guardián de la actividad peligrosa al propietario y lo hace responder solidariamente con el
// conductor, salvo que pruebe que se desprendió materialmente del bien (art. 2356 del Código
// Civil). El registro de entrega y devolución que exige este numeral es precisamente esa prueba —
// no es telemetría de producto, es la defensa del anfitrión. Si alguna vez se quita ese registro
// del flujo, hay que reescribir este numeral, no dejarlo prometiendo algo que ya no existe.

export function ObligacionesDeLasPartes() {
  return (
    <>
      <h2>4. Obligaciones del anfitrión</h2>
      <ul>
        <li>
          Ser propietario del vehículo o estar debidamente autorizado por su
          propietario para darlo en arrendamiento.
        </li>
        <li>
          Mantener vigentes el <strong>SOAT</strong> y, cuando el vehículo esté
          obligado por su antigüedad, la{" "}
          <strong>
            revisión técnico-mecánica y de emisiones contaminantes
          </strong>
          , y entregar el vehículo con la tarjeta de propiedad.
        </li>
        <li>
          Entregar el vehículo en condiciones mecánicas y de seguridad aptas
          para circular, con los elementos de seguridad exigidos por la norma de
          tránsito.
        </li>
        <li>
          Describir el vehículo de forma veraz. Publicar información engañosa
          sobre su estado, características o disponibilidad puede constituir
          información engañosa sancionable conforme a la Ley 1480 de 2011.
        </li>
      </ul>
      <p>
        <strong>Advertencia importante sobre seguros.</strong> El SOAT ampara
        únicamente daños a las personas, no los daños al vehículo ni a bienes de
        terceros. Además,{" "}
        <strong>
          muchas pólizas voluntarias de automóvil excluyen el uso del vehículo
          en arrendamiento
        </strong>
        . Antes de publicar, confirma por escrito con tu aseguradora que tu
        póliza cubre este uso. Verificarlo es responsabilidad tuya y no podemos
        hacerlo por ti.
      </p>

      <h2>5. Obligaciones del arrendatario</h2>
      <p>
        <strong>5.1.</strong> Conducir personalmente y con licencia vigente. No
        puedes permitir que conduzca una persona distinta de la registrada en la
        reserva.
      </p>
      <p>
        <strong>5.2.</strong> Devolver el vehículo en la fecha y lugar
        acordados, en el mismo estado en que lo recibiste, salvo el desgaste
        normal por el uso previsto.
      </p>
      <p>
        <strong>5.3.</strong>{" "}
        <strong>
          Está prohibido usar el vehículo para transportar personas o cosas de
          terceros a cambio de remuneración.
        </strong>{" "}
        Hacerlo convierte la operación en un contrato de transporte, que exige
        habilitación conforme al Decreto 1079 de 2015, te expone a sanciones de
        tránsito y puede dejar sin cobertura los seguros del vehículo. Es causal
        de suspensión inmediata de la cuenta.
      </p>
      <p>
        <strong>5.4.</strong> Tampoco puedes subarrendar el vehículo, sacarlo
        del territorio nacional, usarlo en competencias, emplearlo para remolcar
        o para enseñar a conducir, ni conducirlo bajo los efectos del alcohol o
        de sustancias psicoactivas.
      </p>

      <h2>6. Entrega, devolución y custodia del vehículo</h2>
      <p>
        Con la entrega material del vehículo,{" "}
        <strong>
          el arrendatario asume su tenencia, uso, control y dirección
        </strong>{" "}
        durante todo el período de la reserva, y con ello la condición de
        guardián de la actividad peligrosa de conducción para efectos del
        artículo 2356 del Código Civil.
      </p>
      <p>
        Esto no es una formalidad. Conforme a la jurisprudencia de la Corte
        Suprema de Justicia, el propietario de un vehículo se presume guardián y
        responde solidariamente con el conductor,{" "}
        <strong>
          salvo que pruebe que se desprendió materialmente del bien
        </strong>
        . Por eso la plataforma deja constancia de la fecha y hora de entrega y
        de devolución de cada reserva, y de quién la tomó: ese registro es la
        prueba que permite al anfitrión acreditar ese desprendimiento. Ambas
        partes se obligan a registrar la entrega y la devolución en la
        plataforma.
      </p>

      <h2>7. Multas, comparendos y peajes</h2>
      <p>
        Las infracciones de tránsito cometidas durante una reserva son de cargo
        de quien conducía, igual que los peajes y los gastos de parqueo o grúa
        que se causen en ese período.
      </p>
      <p>
        Ten presente que la Corte Constitucional, en la sentencia C-038 de 2020,
        declaró inexequible la responsabilidad solidaria del propietario del
        vehículo por las infracciones detectadas con medios tecnológicos: la
        sanción debe ser personalmente imputable a quien condujo. Si te llega un
        comparendo por fotodetección correspondiente a una reserva, podemos
        entregarte —a ti o a la autoridad de tránsito que lo requiera— la
        constancia de quién tenía el vehículo en esa fecha y hora.
      </p>
    </>
  );
}
