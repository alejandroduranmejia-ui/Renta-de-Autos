-- Permisos mínimos para el rol con el que la aplicación se conecta en tiempo de ejecución.
--
-- Hasta la auditoría del 2026-08-08 la app se conectaba como `postgres`. En Supabase ese rol no es
-- superusuario, pero sí tiene CREATEROLE, CREATEDB, BYPASSRLS y es dueño de todas las tablas.
-- Medido en local, con `postgres` una inyección SQL podía: leer `auth.users` (los usuarios y sus
-- contraseñas cifradas), crear roles nuevos, borrar el registro de auditoría y leer `pg_authid`.
-- Con `app_user` las cuatro cosas quedan bloqueadas.
--
-- ESTA MIGRACIÓN NO CREA EL ROL. Crearlo exige una contraseña, y una contraseña no puede vivir en
-- un archivo versionado. El rol se crea a mano una vez por entorno (ver la sección "Deployment" de
-- CLAUDE.md); aquí solo se otorgan permisos, y solo si el rol ya existe. Así la migración es
-- idempotente y no rompe ningún entorno donde el rol todavía no esté creado.
--
-- BYPASSRLS es deliberado y se fija al crear el rol, no aquí. La app hace su propia autorización
-- en cada Server Action y se conecta con una sola conexión compartida, no una por usuario: sin
-- BYPASSRLS, la política de `messages` (pensada para el rol `authenticated` del navegador) dejaría
-- al servidor sin poder leer ningún mensaje.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'app_user') then
    raise notice 'app_user no existe todavía — se omiten los grants. Créalo siguiendo CLAUDE.md y vuelve a correr la migración.';
    return;
  end if;

  grant usage on schema public to app_user;

  -- Lectura y escritura de datos, nunca DDL: `app_user` no es dueño de ninguna tabla, así que no
  -- puede alterarlas ni borrarlas.
  grant select, insert, update on all tables in schema public to app_user;
  grant usage, select on all sequences in schema public to app_user;

  -- DELETE solo donde la aplicación borra de verdad: `unblockVehicleDatesCore`. En todo lo demás
  -- las bajas son lógicas (`vehicles.deleted_at`) o simplemente no existen, y `audit_log` y
  -- `payment_events` son append-only por diseño (.claude/rules/database.md). Sin este recorte, una
  -- inyección podría vaciar las reservas o borrar la auditoría de un admin.
  grant delete on table availability_exceptions to app_user;

  -- Para que las tablas de migraciones futuras no queden sin permisos y rompan el despliegue
  -- siguiente.
  alter default privileges in schema public
    grant select, insert, update on tables to app_user;
  alter default privileges in schema public
    grant usage, select on sequences to app_user;

  -- `/api/health` consulta la última migración aplicada.
  grant usage on schema drizzle to app_user;
  grant select on drizzle.__drizzle_migrations to app_user;
end $$;
