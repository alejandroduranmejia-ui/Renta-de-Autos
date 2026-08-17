CREATE TABLE "content_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" uuid NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'open' NOT NULL,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"resolution_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_content_report_target_type" CHECK ("content_reports"."target_type" in ('vehicle','message','user')),
	CONSTRAINT "chk_content_report_reason" CHECK ("content_reports"."reason" in ('spam','fraude','contenido_sexual','acoso','violencia','datos_personales','otro')),
	CONSTRAINT "chk_content_report_status" CHECK ("content_reports"."status" in ('open','actioned','dismissed'))
);
--> statement-breakpoint
CREATE TABLE "user_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"blocker_id" uuid NOT NULL,
	"blocked_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_user_blocks_not_self" CHECK ("user_blocks"."blocker_id" <> "user_blocks"."blocked_id")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "suspended_reason" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "hidden_reason" text;--> statement-breakpoint
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_reports" ADD CONSTRAINT "content_reports_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocker_id_users_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocked_id_users_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_content_reports_reporter_id" ON "content_reports" USING btree ("reporter_id");--> statement-breakpoint
CREATE INDEX "idx_content_reports_target" ON "content_reports" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "idx_content_reports_open" ON "content_reports" USING btree ("created_at") WHERE "content_reports"."status" = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX "uq_content_reports_open_per_reporter" ON "content_reports" USING btree ("reporter_id","target_type","target_id") WHERE "content_reports"."status" = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX "uq_user_blocks_pair" ON "user_blocks" USING btree ("blocker_id","blocked_id");--> statement-breakpoint
CREATE INDEX "idx_user_blocks_blocked_id" ON "user_blocks" USING btree ("blocked_id");--> statement-breakpoint

-- Añadido a mano: `updated_at` se mantiene por trigger, nunca por código de aplicación
-- (.claude/rules/database.md). `set_updated_at()` ya existe desde la migración 0000.
-- `user_blocks` no lleva trigger porque no tiene `updated_at`: se crea y se borra, nunca se edita.
CREATE TRIGGER trg_content_reports_updated_at BEFORE UPDATE ON "content_reports" FOR EACH ROW EXECUTE FUNCTION set_updated_at();--> statement-breakpoint

-- Añadido a mano: permisos de `app_user` para las tablas nuevas.
--
-- El `alter default privileges` de la migración 0006 ya cubre select/insert/update en cualquier
-- tabla que cree `postgres` de aquí en adelante, así que las dos tablas nuevas nacen legibles y
-- escribibles. Lo que ese default NO cubre es DELETE, que se otorga tabla por tabla a propósito.
--
-- Las cuatro tablas de abajo son exactamente donde la aplicación borra filas de verdad:
--
--   * `user_blocks` — desbloquear a alguien borra la fila; no hay baja lógica que tenga sentido aquí.
--   * `vehicle_photos`, `vehicle_documents`, `identity_verifications` — borrado de cuenta
--     (guideline 5.1.1(v)). Una cédula o una póliza son justamente lo que el usuario quiere que
--     desaparezca cuando pide que se borre su cuenta; dejar la fila apuntando a un objeto ya
--     eliminado del bucket sería un registro huérfano sin valor de auditoría.
--
-- Deliberadamente NO se otorga DELETE sobre `bookings`, `charges`, `transfers`, `messages`,
-- `audit_log` ni `payment_events`: el borrado de cuenta los seudonimiza o los conserva, porque son
-- el registro fiscal y de auditoría de operaciones que sí ocurrieron.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then
    raise notice 'app_user no existe todavía — se omiten los grants. Créalo siguiendo CLAUDE.md y vuelve a correr la migración.';
    return;
  end if;

  grant select, insert, update on table content_reports to app_user;
  grant select, insert, update, delete on table user_blocks to app_user;
  grant delete on table vehicle_photos to app_user;
  grant delete on table vehicle_documents to app_user;
  grant delete on table identity_verifications to app_user;
end $$;