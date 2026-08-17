import Link from "next/link";
import { BlockButton } from "@/components/app/block-button";
import { DeleteAccount } from "@/components/app/delete-account";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initials } from "@/lib/format";
import { SUPPORT_EMAIL, SUPPORT_RESPONSE_HOURS } from "@/lib/legal";
import { updateDisplayName } from "@/server/account/mutations";
import { getDeletionBlocker } from "@/server/account/service";
import {
  isApplePrivateRelay,
  necesitaNombreReal,
} from "@/server/auth/display-name";
import { requireUser } from "@/server/auth/guards";
import { listBlockedUsers } from "@/server/moderation/queries";

// Pantalla de Cuenta. Reúne en un solo sitio las tres cosas que la App Store exige que el usuario
// pueda hacer y encontrar sin ayuda:
//
//   * eliminar la cuenta (5.1.1(v)) — sin pasar por soporte;
//   * gestionar a quién bloqueó (1.2, pieza 3);
//   * contactar al desarrollador (1.2, pieza 5).
//
// Los enlaces legales también viven aquí porque App Store Connect pide sus URLs y el revisor
// comprueba que se alcancen desde dentro de la app.

const ERRORES: Record<string, string> = {
  confirmacion_invalida:
    "Escribe ELIMINAR exactamente para confirmar el borrado.",
  reservas_activas:
    "No pudimos eliminar tu cuenta porque tienes reservas activas.",
  nombre_invalido: "El nombre debe tener entre 2 y 80 caracteres.",
  nombre_rechazado: "Ese nombre contiene lenguaje que no permitimos.",
};

export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; guardado?: string }>;
}) {
  const [actor, { error, guardado }] = await Promise.all([
    requireUser(),
    searchParams,
  ]);
  const [blocked, blockedUsers] = await Promise.all([
    getDeletionBlocker(actor.id),
    listBlockedUsers(actor.id),
  ]);

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <h1 className="font-display text-[30px]">Tu cuenta</h1>

      {error && ERRORES[error] && (
        <p
          className="rounded-xl border border-destructive px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          {ERRORES[error]}
        </p>
      )}

      {actor.suspendedAt && (
        // Un suspendido tiene que poder leer por qué lo está y seguir teniendo salida. Sin este
        // aviso, todo le falla sin explicación y acaba escribiendo a soporte convencido de que la
        // app está rota.
        <div className="rounded-xl border border-destructive px-4 py-3 text-sm">
          <p className="font-medium text-destructive">Cuenta suspendida</p>
          <p className="mt-1 text-muted-foreground">
            {actor.suspendedReason ??
              "Tu cuenta está suspendida por incumplir las normas de la comunidad."}{" "}
            Puedes seguir consultando tu información y, si crees que es un
            error, escríbenos a {SUPPORT_EMAIL}.
          </p>
        </div>
      )}

      {guardado === "nombre" && (
        <p className="rounded-xl border border-border px-4 py-3 text-sm text-success">
          Guardamos tu nombre.
        </p>
      )}

      <section className="surface flex flex-col gap-4 p-5">
        <div className="flex items-center gap-4">
          <Avatar className="size-14">
            {actor.avatarUrl && <AvatarImage src={actor.avatarUrl} alt="" />}
            <AvatarFallback>{initials(actor.fullName)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="font-medium text-card-foreground">
              {actor.fullName}
            </span>
            <span className="text-sm text-muted-foreground">{actor.email}</span>
          </div>
        </div>

        {/* Sign in with Apple manda el nombre SOLO en la primera autorización. Quien no lo
            compartió se queda en el genérico, y en la ficha del vehículo eso se lee como
            "Publicado por Usuario" — que es justo lo contrario de la confianza que necesita
            alguien a punto de entregar su carro. */}
        {necesitaNombreReal(actor.fullName) && (
          <p className="text-sm text-muted-foreground">
            Todavía no sabemos cómo te llamas. Tu nombre es lo primero que ve la
            otra parte al considerar una reserva.
          </p>
        )}

        <form action={updateDisplayName} className="flex flex-col gap-2">
          <Label htmlFor="fullName">Nombre visible</Label>
          <div className="flex gap-2">
            <Input
              id="fullName"
              name="fullName"
              defaultValue={
                necesitaNombreReal(actor.fullName) ? "" : actor.fullName
              }
              placeholder="Tu nombre y apellido"
              maxLength={80}
              required
            />
            <Button type="submit" variant="outline">
              Guardar
            </Button>
          </div>
        </form>

        {/* Sin esta explicación, quien entró con Apple cree que le inventamos una dirección. */}
        {isApplePrivateRelay(actor.email) && (
          <p className="text-sm text-muted-foreground">
            Entraste con Apple ocultando tu correo. Esa dirección es un alias de
            reenvío: lo que nos escribas llega igual, y tu correo real no lo
            conocemos.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[24px]">
          Personas bloqueadas ({blockedUsers.length})
        </h2>
        {blockedUsers.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No has bloqueado a nadie. Puedes bloquear a alguien desde su perfil
            o desde una conversación.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {blockedUsers.map((usuario) => (
              <li
                key={usuario.id}
                className="surface flex items-center justify-between px-4 py-3"
              >
                <span className="text-sm font-medium text-card-foreground">
                  {usuario.fullName}
                </span>
                <BlockButton
                  userId={usuario.id}
                  userName={usuario.fullName}
                  blocked
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-[24px]">Soporte</h2>
        <p className="text-sm text-muted-foreground">
          ¿Algo va mal o quieres denunciar un comportamiento? Escríbenos a{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
          >
            {SUPPORT_EMAIL}
          </a>
          . Revisamos cada reporte en menos de {SUPPORT_RESPONSE_HOURS} horas.
        </p>
        <div className="flex gap-4 text-sm">
          <Link
            href="/legal/privacidad"
            className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Política de privacidad
          </Link>
          <Link
            href="/legal/terminos"
            className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Términos y normas de la comunidad
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <h2 className="font-display text-[24px]">Eliminar mi cuenta</h2>
        <DeleteAccount blocked={blocked} />
      </section>
    </div>
  );
}
