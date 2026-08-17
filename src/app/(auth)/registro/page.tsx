import { MailCheck } from "lucide-react";
import Link from "next/link";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUpWithPasswordAction } from "@/server/auth/actions";

const ERROR_MESSAGES: Record<string, string> = {
  datos_invalidos:
    "Revisa tu nombre, correo y contraseña (mínimo 6 caracteres).",
  no_se_pudo_registrar:
    "No se pudo crear la cuenta. ¿Ya existe una con ese correo?",
};

export default async function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; revisa_tu_correo?: string }>;
}) {
  const { error, revisa_tu_correo } = await searchParams;

  if (revisa_tu_correo) {
    return (
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-success-bg">
          <MailCheck className="size-6 text-success" />
        </div>
        <h1 className="font-display text-[34px]">Revisa tu correo</h1>
        <p className="text-muted-foreground">
          Te enviamos un link de confirmación. Ábrelo para activar tu cuenta.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-24">
      <Card className="p-2">
        <CardHeader>
          <CardTitle className="font-display text-[32px] font-normal">
            Crear cuenta
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {error && (
            <p className="rounded-md bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
              {ERROR_MESSAGES[error] ?? "Ocurrió un error, intenta de nuevo."}
            </p>
          )}

          <form
            action={signUpWithPasswordAction}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fullName">Nombre completo</Label>
              <Input id="fullName" type="text" name="fullName" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Correo</Label>
              <Input id="email" type="email" name="email" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                name="password"
                required
                minLength={10}
                aria-describedby="password-hint"
              />
              {/* El servidor exige lo mismo (signUpSchema); esto solo evita que el usuario
                  descubra el requisito después de enviar el formulario. */}
              <p id="password-hint" className="text-xs text-muted-foreground">
                Mínimo 10 caracteres. Una frase que recuerdes es mejor que algo
                corto y complicado.
              </p>
            </div>
            <Button type="submit" className="mt-2 h-10">
              Crear cuenta
            </Button>
          </form>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />o
            <span className="h-px flex-1 bg-border" />
          </div>

          <OAuthButtons />

          {/* Aceptación del EULA. La guideline 1.2 de la App Store exige que quien crea una cuenta
              acepte unas normas con tolerancia cero al contenido objetable — y que esa aceptación
              sea visible, no enterrada. Va debajo de los dos métodos de registro a propósito:
              aplica igual si entras con correo o con un proveedor. */}
          <p className="text-center text-xs text-muted-foreground">
            Al crear una cuenta aceptas los{" "}
            <Link
              href="/legal/terminos"
              className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
            >
              términos y las normas de la comunidad
            </Link>
            , que incluyen tolerancia cero con el contenido objetable y con los
            comportamientos abusivos, y la{" "}
            <Link
              href="/legal/privacidad"
              className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
            >
              política de privacidad
            </Link>
            .
          </p>

          <p className="text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta?{" "}
            <Link
              href="/iniciar-sesion"
              className="text-foreground underline-offset-4 hover:underline"
            >
              Inicia sesión
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
