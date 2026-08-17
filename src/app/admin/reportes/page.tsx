import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/server/auth/guards";
import { reinstateUser, resolveReport } from "@/server/moderation/mutations";
import {
  listOpenReports,
  listSuspendedUsers,
  REPORT_SLA_HOURS,
} from "@/server/moderation/queries";

// Pieza 4 de las cinco de la guideline 1.2: la App Store exige actuar sobre el contenido reportado
// **en menos de 24 horas**, retirando el contenido y expulsando a quien lo publicó. Sin una pantalla
// donde eso se pueda hacer, el botón "Reportar" es decorativo — y esa es una de las formas en que
// una app ya publicada se cae del store, no solo en que la rechacen al entrar.
//
// Vive solo en web a propósito: la app de iPhone es para arrendatarios y anfitriones (decisión del
// dueño del producto), y la moderación la hace el equipo desde un escritorio.

const TARGET_LABEL: Record<string, string> = {
  vehicle: "Publicación",
  message: "Mensaje",
  user: "Perfil",
};

const REASON_LABEL: Record<string, string> = {
  spam: "Spam o publicidad",
  fraude: "Fraude o estafa",
  contenido_sexual: "Contenido sexual",
  acoso: "Acoso o insultos",
  violencia: "Amenazas o violencia",
  datos_personales: "Datos personales de terceros",
  otro: "Otro",
};

function formatHours(hours: number) {
  if (hours < 1) return "hace menos de 1 h";
  if (hours < 24) return `hace ${Math.floor(hours)} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

export default async function AdminReportesPage() {
  // El layout de /admin ya guarda la sección, pero la autorización se repite en cada página y no se
  // delega al layout (CLAUDE.md, regla 7).
  await requireAdmin();

  const [reports, suspended] = await Promise.all([
    listOpenReports(),
    listSuspendedUsers(),
  ]);

  const overdue = reports.filter((r) => r.overdue).length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[32px]">Reportes abiertos</h1>
        <p className="text-sm text-muted-foreground">
          Compromiso con la App Store: resolver cada reporte en menos de{" "}
          {REPORT_SLA_HOURS} horas.
        </p>
      </div>

      {/* Fila de KPIs del handoff (§7): cifra en Instrument Serif 38px y la lectura de apoyo
          debajo. Solo tres, y los tres salen de consultas que ya existían — el panel del
          prototipo muestra métricas (GMV, aperturas remotas) que este producto no calcula. */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="surface flex flex-col gap-1 rounded-xl p-5">
          <span className="font-display text-[38px] leading-none">
            {reports.length}
          </span>
          <span className="eyebrow">Reportes abiertos</span>
        </div>
        <div className="surface flex flex-col gap-1 rounded-xl p-5">
          <span
            className={`font-display text-[38px] leading-none ${overdue > 0 ? "text-danger" : ""}`}
          >
            {overdue}
          </span>
          <span className="eyebrow">Fuera de plazo</span>
        </div>
        <div className="surface flex flex-col gap-1 rounded-xl p-5">
          <span className="font-display text-[38px] leading-none">
            {suspended.length}
          </span>
          <span className="eyebrow">Cuentas suspendidas</span>
        </div>
      </div>

      {reports.length === 0 ? (
        <p className="text-muted-foreground">No hay reportes pendientes.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => (
            // Borde izquierdo de 2px en el color de la severidad (handoff §7): un reporte fuera
            // de plazo se distingue de la lista antes de leer una palabra.
            <li
              key={report.id}
              data-reveal="row"
              className={`surface flex flex-col gap-3 rounded-xl border-l-2 p-4.5 ${
                report.overdue ? "border-l-danger" : "border-l-warn"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Badge>
                      {TARGET_LABEL[report.targetType] ?? report.targetType}
                    </Badge>
                    <span className="text-sm font-medium text-card-foreground">
                      {REASON_LABEL[report.reason] ?? report.reason}
                    </span>
                    {report.overdue && (
                      <span className="flex items-center gap-1 text-xs font-medium text-destructive">
                        <AlertTriangle className="size-3.5" />
                        Fuera de plazo
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Reportado por {report.reporterName}{" "}
                    {formatHours(report.hoursOpen)}
                  </p>
                </div>
              </div>

              {/* El contenido reportado, para decidir sin abrir otra pestaña. */}
              {report.preview && (
                <blockquote className="rounded-xl border border-border bg-muted px-3 py-2 text-sm text-foreground">
                  {report.preview}
                </blockquote>
              )}
              {report.note && (
                <p className="text-sm text-muted-foreground">
                  Nota de quien reporta: {report.note}
                </p>
              )}

              <p className="text-sm text-muted-foreground">
                Autor: {report.offenderName ?? "desconocido"}
                {report.offenderSuspended && " — ya suspendido"}
                {report.targetAlreadyHidden && " — contenido ya retirado"}
              </p>

              <form
                action={resolveReport}
                className="flex flex-col gap-3 border-t border-border pt-3"
              >
                <input type="hidden" name="reportId" value={report.id} />

                <div className="flex flex-wrap items-center gap-4">
                  {/* Para un perfil no hay contenido que retirar: la acción es suspender. */}
                  {report.targetType !== "user" && (
                    <label className="flex items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        name="hideTarget"
                        defaultChecked={!report.targetAlreadyHidden}
                      />
                      Retirar el contenido
                    </label>
                  )}
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input type="checkbox" name="suspendOffender" />
                    Suspender al autor
                  </label>
                </div>

                <input
                  name="resolutionNote"
                  maxLength={1000}
                  placeholder="Motivo de la decisión (queda en la auditoría)"
                  className="rounded-lg border border-input px-3 py-2 text-sm"
                />

                <div className="flex gap-2">
                  <Button
                    type="submit"
                    name="decision"
                    value="actioned"
                    size="sm"
                    variant="destructive"
                  >
                    Aplicar y cerrar
                  </Button>
                  <Button
                    type="submit"
                    name="decision"
                    value="dismissed"
                    size="sm"
                    variant="outline"
                  >
                    Desestimar
                  </Button>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[26px]">
          Cuentas suspendidas ({suspended.length})
        </h2>
        {suspended.length === 0 ? (
          <p className="text-muted-foreground">Ninguna cuenta suspendida.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {suspended.map((user) => (
              <li
                key={user.id}
                className="surface flex items-center justify-between px-4 py-3"
              >
                <div>
                  <p className="font-medium text-card-foreground">
                    {user.fullName}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {user.email}
                    {user.suspendedReason && ` — ${user.suspendedReason}`}
                  </p>
                </div>
                {/* Toda suspensión tiene que poder revertirse: un reporte infundado no puede
                    convertirse en una expulsión permanente sin apelación. */}
                <form action={reinstateUser}>
                  <input type="hidden" name="userId" value={user.id} />
                  <Button type="submit" size="sm" variant="outline">
                    Reactivar
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
