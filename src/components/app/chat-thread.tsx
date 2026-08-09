"use client";

import { useEffect, useRef, useState } from "react";
import { BlockButton } from "@/components/app/block-button";
import { ReportButton } from "@/components/app/report-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { sendMessage } from "@/server/messages/mutations";

type Message = {
  id: string;
  senderId: string;
  /** `null` cuando lo retiró un moderador — el cuerpo nunca llega al cliente. */
  body: string | null;
  hidden: boolean;
  createdAt: string;
};

type Counterpart = { id: string; fullName: string; avatarUrl: string | null };

// Suscripción a Supabase Realtime (Postgres Changes) filtrada por `booking_id` — la política RLS
// de la migración 0003 es la que de verdad decide qué INSERTs le llegan a este cliente; el filtro
// de aquí es solo para no reprocesar eventos de otras reservas si algún día esa política cambia
// (blueprint.md §9, paso 13).
export function ChatThread({
  bookingId,
  currentUserId,
  counterpart,
  blocked,
  initialMessages,
}: {
  bookingId: string;
  currentUserId: string;
  counterpart: Counterpart;
  blocked: boolean;
  initialMessages: Message[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // Un hilo bloqueado no se suscribe: no hay mensajes nuevos que esperar, y mantener el canal
    // abierto sería pagar una conexión de Realtime por una conversación cerrada.
    if (blocked) return;

    let cancelled = false;
    const supabase = createSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | undefined;

    // Realtime valida el rol de la conexión (RLS) contra los claims del `access_token` en el
    // instante exacto del join — si se suscribe antes de que la sesión termine de hidratarse
    // desde la cookie, el primer join sale sin token (rol `anon`, sin grant sobre `messages`) y
    // Realtime lo rechaza para siempre, sin reintentar solo porque `setAuth` llegue después. Un
    // solo `getSession()` puede resolver con `session: null` incluso con una cookie válida si se
    // llama antes de que el cliente termine de hidratarla — `onAuthStateChange` es el patrón que
    // Supabase recomienda para esto: dispara con el estado ya resuelto (evento inicial) y de
    // nuevo ante cualquier cambio, así que esperamos a la primera vez que traiga una sesión real
    // antes de suscribirnos, en vez de decidir en un único punto en el tiempo.
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (cancelled || channel || !session) return;
        supabase.realtime.setAuth(session.access_token);
        channel = supabase
          .channel(`messages:booking:${bookingId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "messages",
              filter: `booking_id=eq.${bookingId}`,
            },
            (payload) => {
              const row = payload.new as {
                id: string;
                sender_id: string;
                body: string;
                created_at: string;
              };
              setMessages((current) =>
                current.some((m) => m.id === row.id)
                  ? current
                  : [
                      ...current,
                      {
                        id: row.id,
                        senderId: row.sender_id,
                        body: row.body,
                        hidden: false,
                        createdAt: row.created_at,
                      },
                    ],
              );
            },
          )
          .subscribe();
      },
    );

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
      if (channel) supabase.removeChannel(channel);
    };
  }, [bookingId, blocked]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">
          {counterpart.fullName}
        </p>
        <div className="flex items-center gap-1">
          <ReportButton targetType="user" targetId={counterpart.id} />
          <BlockButton
            userId={counterpart.id}
            userName={counterpart.fullName}
            blocked={blocked}
          />
        </div>
      </div>

      <ul className="flex flex-col gap-2" aria-label="Mensajes">
        {messages.length === 0 && (
          <li className="text-sm text-muted-foreground">
            Aún no hay mensajes, escribe para coordinar la entrega.
          </li>
        )}
        {messages.map((m) => (
          <li
            key={m.id}
            data-sender={m.senderId === currentUserId ? "self" : "other"}
            className="group flex items-start justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm"
          >
            {m.hidden ? (
              <span className="italic text-muted-foreground">
                Mensaje retirado por moderación.
              </span>
            ) : (
              <span>{m.body}</span>
            )}
            {/* Reportar solo tiene sentido sobre lo que escribió el otro, y solo si sigue visible. */}
            {!m.hidden && m.senderId !== currentUserId && (
              <ReportButton targetType="message" targetId={m.id} label="" />
            )}
          </li>
        ))}
      </ul>

      {blocked ? (
        <p className="rounded-xl border border-border px-3 py-2 text-sm text-muted-foreground">
          Esta conversación está cerrada por un bloqueo. Desbloquea para volver
          a escribir.
        </p>
      ) : (
        <form
          ref={formRef}
          action={async (formData) => {
            setError(null);
            try {
              await sendMessage(formData);
              formRef.current?.reset();
            } catch (err) {
              // El filtro de contenido y el límite de tasa llegan aquí. Sin este catch, un mensaje
              // rechazado se veía como si la app estuviera rota: el campo se quedaba lleno y no
              // pasaba nada.
              setError(
                err instanceof Error
                  ? err.message
                  : "No pudimos enviar el mensaje.",
              );
            }
          }}
          className="flex flex-col gap-2"
        >
          <div className="flex gap-2">
            <input type="hidden" name="bookingId" value={bookingId} />
            <input
              name="body"
              placeholder="Escribe un mensaje"
              required
              maxLength={2000}
              className="flex-1 rounded-lg border border-input px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Enviar
            </button>
          </div>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
