import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Lectura ligera de la sesión — para mostrar el nombre del usuario en la UI, no para decidir
// autorización. requireUser() (guards.ts) es la única verificación que de verdad cuenta.
//
// Envuelto en `cache()` por la misma razón que `getVehicleDetail` (ver la nota de CLAUDE.md sobre
// la excepción a la tabla de límites): `site-header.tsx` lo llama en TODA página, y desde el
// 2026-08-08 las páginas públicas también lo llaman para saber a quién esconderle las
// publicaciones de un usuario bloqueado. Sin deduplicar, cada visita a una ficha hace dos
// `auth.getUser()` —dos viajes de red al servidor de Auth de Supabase— donde basta uno.
//
// `cache()` deduplica dentro de una misma petición y no comparte nada entre peticiones distintas,
// así que no introduce riesgo de servirle a alguien la sesión de otro.
export const getSession = cache(async function getSession() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { user } : null;
});
