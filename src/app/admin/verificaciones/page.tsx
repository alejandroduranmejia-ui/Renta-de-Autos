import { eq } from "drizzle-orm";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { identityVerifications, users } from "@/lib/db/schema";
import { openDocument, reviewVerification } from "@/server/identity/mutations";

export default async function AdminVerificacionesPage() {
  const pending = await db
    .select({
      id: identityVerifications.id,
      documentType: identityVerifications.documentType,
      filePath: identityVerifications.filePath,
      userEmail: users.email,
      userName: users.fullName,
    })
    .from(identityVerifications)
    .innerJoin(users, eq(users.id, identityVerifications.userId))
    .where(eq(identityVerifications.status, "pending"));

  return (
    <div className="flex flex-col gap-5.5">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-display text-[32px]">Verificaciones por revisar</h1>
        <span className="font-display text-[38px] leading-none">
          {pending.length}
        </span>
      </div>

      {pending.length === 0 ? (
        <p className="text-muted-foreground">
          No hay nada pendiente de revisar.
        </p>
      ) : (
        <div className="surface overflow-hidden rounded-xl">
          {/* Encabezado de tabla en versalitas de 12px (handoff §7). Se oculta en móvil, donde
              cada fila se apila y las etiquetas de columna dejan de alinear con nada. */}
          <div className="hidden grid-cols-[1.3fr_1fr_1fr_auto] gap-4 border-b border-border px-5 py-3.5 md:grid">
            <span className="eyebrow">Usuario</span>
            <span className="eyebrow">Correo</span>
            <span className="eyebrow">Documento</span>
            <span className="eyebrow text-right">Acción</span>
          </div>

          <ul>
            {pending.map((v) => (
              <li
                key={v.id}
                data-reveal="row"
                className="grid gap-3 border-b border-border px-5 py-4 transition-colors duration-200 last:border-b-0 hover:bg-foreground/3 md:grid-cols-[1.3fr_1fr_1fr_auto] md:items-center md:gap-4"
              >
                <span className="font-medium">{v.userName}</span>
                <span className="text-sm text-muted-foreground">
                  {v.userEmail}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {v.documentType}
                </span>

                <div className="flex flex-wrap justify-end gap-2">
                  {/* Sin esto el admin aprobaba sin ver nada. Abre en una pestaña nueva con una
                      URL firmada de 60 segundos, y el acceso queda en `audit_log`. */}
                  <form action={openDocument} target="_blank" rel="noopener">
                    <input type="hidden" name="filePath" value={v.filePath} />
                    <input
                      type="hidden"
                      name="targetType"
                      value="identity_verification"
                    />
                    <input type="hidden" name="targetId" value={v.id} />
                    <Button type="submit" size="sm" variant="outline">
                      <Eye className="size-4" />
                      Ver documento
                    </Button>
                  </form>
                  <form action={reviewVerification}>
                    <input type="hidden" name="verificationId" value={v.id} />
                    <input type="hidden" name="decision" value="approved" />
                    <Button type="submit" size="sm" variant="dark">
                      Aprobar
                    </Button>
                  </form>
                  <form action={reviewVerification}>
                    <input type="hidden" name="verificationId" value={v.id} />
                    <input type="hidden" name="decision" value="rejected" />
                    <input
                      type="hidden"
                      name="rejectionReason"
                      value="Documento ilegible o inválido"
                    />
                    <Button type="submit" size="sm" variant="destructive">
                      Rechazar
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
