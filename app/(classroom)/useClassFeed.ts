"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { shortName } from "@/lib/names";
import { browserClient } from "@/lib/supabase/browser";
import type { ChatMessage, ReactionKind } from "./types";

type Row = {
  id: string;
  user_id: string;
  body: string;
  is_question: boolean;
  answered_at: string | null;
  deleted_at: string | null;
  created_at: string;
};

const KINDS: readonly string[] = ["thumbsUp", "check", "heart", "clock"] satisfies ReactionKind[];

/* The slide shows five reactions at once. Every reaction sent reaches the
   whole room, and Supabase limits messages per second (then disconnects
   people, chat included), so once this many were seen in the last second a
   browser saves its reaction without sending it. */
const MAX_REACTIONS_PER_SECOND = 5;

/* A class's chat, questions, reactions and raised hands, live: the page
   renders what's saved, then Supabase Realtime streams changes from
   everyone in the room. Reactions use a private Broadcast channel instead
   (supabase/migrations/20261223000000_reactions_broadcast.sql): they are
   for show, and the saved rows are the true count. Writes go straight to the database as the signed-in
   user; Row Level Security decides what they may do. */
export function useClassFeed(opts: {
  sessionId: string;
  viewerId: string;
  instructorIds: string[];
  timeZone: string;
  initialChat: ChatMessage[];
  /* Someone else reacted. Not called for every one in a burst. */
  onReaction?: (kind: ReactionKind, mine: boolean) => void;
  onHands?: () => void;
}) {
  const { sessionId, viewerId, timeZone } = opts;
  const [messages, setMessages] = useState(opts.initialChat);
  const [error, setError] = useState("");
  const names = useRef(new Map(opts.initialChat.map((m) => [m.userId, m.author])));
  const instructors = useRef(new Set(opts.instructorIds));
  const onReaction = useRef(opts.onReaction);
  const onHands = useRef(opts.onHands);
  /* The reactions channel once joined, and when recent reactions were seen. */
  const reactions = useRef<RealtimeChannel | null>(null);
  const recent = useRef<number[]>([]);
  // Keep the latest callbacks without resubscribing to Realtime.
  useEffect(() => {
    onReaction.current = opts.onReaction;
    onHands.current = opts.onHands;
  });

  const toMessage = useCallback(
    (r: Row, author: string): ChatMessage => ({
      id: r.id,
      userId: r.user_id,
      author,
      time: new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(r.created_at)),
      body: r.body,
      role: r.user_id === viewerId ? "you" : instructors.current.has(r.user_id) ? "instructor" : undefined,
      question: r.is_question,
      answered: Boolean(r.answered_at),
    }),
    [timeZone, viewerId],
  );

  useEffect(() => {
    const supabase = browserClient();

    async function nameOf(userId: string) {
      const known = names.current.get(userId);
      if (known) return known;
      const { data } = await supabase.from("people").select("name, role").eq("id", userId).maybeSingle();
      const name = data?.name ? shortName(data.name) : "A classmate";
      names.current.set(userId, name);
      if (data && data.role !== "student") instructors.current.add(userId);
      return name;
    }

    const channel = supabase
      .channel(`class-${sessionId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `session_id=eq.${sessionId}` },
        async ({ new: row }) => {
          const r = row as Row;
          if (r.deleted_at) return;
          const message = toMessage(r, await nameOf(r.user_id));
          setMessages((list) => (list.some((m) => m.id === r.id) ? list : [...list, message]));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "chat_messages", filter: `session_id=eq.${sessionId}` },
        ({ new: row }) => {
          const r = row as Row;
          setMessages((list) =>
            r.deleted_at
              ? list.filter((m) => m.id !== r.id)
              : list.map((m) => (m.id === r.id ? { ...m, answered: Boolean(r.answered_at) } : m)),
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "attendance", filter: `session_id=eq.${sessionId}` },
        () => onHands.current?.(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, viewerId, toMessage]);

  useEffect(() => {
    const supabase = browserClient();
    let left = false;
    let channel: RealtimeChannel | null = null;
    // A private channel is checked as it's joined, so the sign-in goes first.
    void supabase.realtime.setAuth().then(() => {
      if (left) return;
      const joining = supabase
        .channel(`reactions:${sessionId}`, { config: { private: true } })
        .on("broadcast", { event: "reaction" }, ({ payload }) => {
          // Sent by another browser, so check it before showing it.
          const kind = (payload as { kind?: unknown } | undefined)?.kind;
          if (typeof kind !== "string" || !KINDS.includes(kind)) return;
          recent.current.push(Date.now());
          onReaction.current?.(kind as ReactionKind, false);
        });
      channel = joining;
      joining.subscribe((status) => {
        if (!left) reactions.current = status === "SUBSCRIBED" ? joining : null;
      });
    });
    return () => {
      left = true;
      reactions.current = null;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const send = useCallback(
    async (body: string, question: boolean) => {
      const supabase = browserClient();
      const { data, error: insertError } = await supabase
        .from("chat_messages")
        .insert({ session_id: sessionId, user_id: viewerId, body, is_question: question })
        .select("id, user_id, body, is_question, answered_at, deleted_at, created_at")
        .single();
      if (insertError || !data) {
        setError("Your message wasn't sent. Try again.");
        return false;
      }
      setError("");
      const message = toMessage(data as Row, names.current.get(viewerId) ?? "You");
      setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
      return true;
    },
    [sessionId, viewerId, toMessage],
  );

  const react = useCallback(
    async (kind: ReactionKind) => {
      const now = Date.now();
      recent.current = recent.current.filter((t) => now - t < 1000);
      if (reactions.current && recent.current.length < MAX_REACTIONS_PER_SECOND) {
        recent.current.push(now);
        void reactions.current.send({ type: "broadcast", event: "reaction", payload: { kind } });
      }
      await browserClient().from("reactions").insert({ session_id: sessionId, user_id: viewerId, kind });
    },
    [sessionId, viewerId],
  );

  const setHand = useCallback(
    async (userId: string, raised: boolean) => {
      await browserClient()
        .from("attendance")
        .update({ hand_raised_at: raised ? new Date().toISOString() : null })
        .eq("session_id", sessionId)
        .eq("user_id", userId);
    },
    [sessionId],
  );

  const markAnswered = useCallback(async (id: string) => {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, answered: true } : m)));
    await browserClient().from("chat_messages").update({ answered_at: new Date().toISOString() }).eq("id", id);
  }, []);

  return { messages, error, send, react, setHand, markAnswered };
}
