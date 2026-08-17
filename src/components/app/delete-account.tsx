"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteAccount } from "@/server/account/mutations";

// Guideline 5.1.1(v): el borrado tiene que estar DENTRO de la app y alcanzarse en pocos toques.
// Aquí son dos: Cuenta → Eliminar mi cuenta. Nada de "escríbenos a soporte y lo hacemos por ti",
// que es el patrón que Apple rechaza explícitamente.

const PALABRA = "ELIMINAR";

export function DeleteAccount({
  blocked,
}: {
  blocked: { count: number } | null;
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");

  if (blocked) {
    // El impedimento se muestra ANTES de abrir el formulario, no después de teclear la palabra.
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Tienes {blocked.count}{" "}
          {blocked.count === 1 ? "reserva activa" : "reservas activas"}. Para
          eliminar tu cuenta, cancélalas o espera a que terminen — así nadie se
          queda sin poder coordinar una entrega o una devolución.
        </p>
        <Button variant="destructive" disabled>
          Eliminar mi cuenta
        </Button>
      </div>
    );
  }

  if (!abierto) {
    return (
      <Button variant="destructive" onClick={() => setAbierto(true)}>
        Eliminar mi cuenta
      </Button>
    );
  }

  return (
    <form action={deleteAccount} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">
          Esto no se puede deshacer.
        </p>
        <p>
          Se eliminan tu perfil, tus documentos de identidad, las fotos y los
          documentos de tus vehículos, y tus publicaciones dejan de estar
          disponibles. El contenido de tus mensajes se borra.
        </p>
        <p>
          Se conservan los registros de pagos y reservas ya realizados, sin tus
          datos personales asociados: la ley nos obliga a guardarlos y así lo
          dice nuestra política de privacidad.
        </p>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-foreground">
          Escribe <strong>{PALABRA}</strong> para confirmar
        </span>
        <input
          name="confirmation"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          autoComplete="off"
          className="rounded-lg border border-input px-3 py-2 text-sm"
        />
      </label>

      <div className="flex gap-2">
        <Button
          type="submit"
          variant="destructive"
          disabled={texto !== PALABRA}
        >
          Eliminar definitivamente
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setAbierto(false);
            setTexto("");
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
