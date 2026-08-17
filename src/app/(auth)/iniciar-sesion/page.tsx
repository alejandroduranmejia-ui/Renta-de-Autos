import Link from "next/link";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeNextPath } from "@/lib/safe-redirect";
import { signInWithPasswordAction } from "@/server/auth/actions";

const ERROR_MESSAGES: Record<string, string> = {
  datos_invalidos: "Revisa el correo y la contraseña.",
  credenciales_invalidas: "Correo o contraseña incorrectos.",
  google_no_disponible:
    "El inicio de sesión con Google no está disponible ahora mismo.",
  apple_no_disponible:
    "El inicio de sesión con Apple no está disponible ahora mismo.",
  confirmacion_invalida: "El link de confirmación no es válido o ya expiró.",
};

export default async function IniciarSesionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next: rawNext, error } = await searchParams;
  // Se sanea también aquí, no solo en la Server Action. La acción ya ignora un destino externo,
  // así que la redirección era segura — pero sin esto el HTML seguía mostrando
  // `value="https://sitio-falso.com"` en el campo oculto, lo que hace que el arreglo parezca
  // ausente al revisarlo desde fuera y deja contenido del atacante reflejado en la página.
  const next = safeNextPath(rawNext);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-24">
      <Card className="p-3">
        <CardHeader>
          <CardTitle className="font-display text-[32px] font-normal">
            Iniciar sesión
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {error && (
            <p className="rounded-md bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
              {ERROR_MESSAGES[error] ?? "Ocurrió un error, intenta de nuevo."}
            </p>
          )}

          <form
            action={signInWithPasswordAction}
            className="flex flex-col gap-4"
          >
            <input type="hidden" name="next" value={next} />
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
                minLength={6}
              />
            </div>
            <Button type="submit" size="lg" className="mt-2 w-full">
              Iniciar sesión
            </Button>
          </form>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />o
            <span className="h-px flex-1 bg-border" />
          </div>

          <OAuthButtons next={next} />

          <p className="text-center text-sm text-muted-foreground">
            ¿No tienes cuenta?{" "}
            <Link
              href="/registro"
              className="text-foreground underline-offset-4 hover:underline"
            >
              Regístrate
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
