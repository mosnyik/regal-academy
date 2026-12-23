"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { shortName } from "@/lib/names";
import { browserClient } from "@/lib/supabase/browser";
import { CHAT_LIMIT, mergeChat } from "./mergeChat";
import type { ChatMessage, ReactionKind } from "./types";

/* A saved message, with its author. The database broadcasts the same shape. */
type Row = {
  id: string;
  user_id: string;
  body: string;
  is_question: boolean;
  answered_at: string | null;
  created_at: string;
  author: { name: string | null; staff?: boolean; role?: string } | null;
};

const COLUMNS = "id, user_id, body, is_question, answered_at, created_at, author:people!user_id(name, role)";

const isStaff = (author: Row["author"]) => Boolean(author?.staff || (author?.role && author.role !== "student"));

const KINDS: readonly string[] = ["thumbsUp", "check", "heart", "clock"] satisfies ReactionKind[];

/* The slide shows five reactions at once. Every reaction sent reaches the
   whole room, and Supabase limits messages per second (then disconnects
   people, chat included), so once this many were seen in the last second a
   browser saves its reaction without sending it. */
const MAX_REACTIONS_PER_SECOND = 5;

/* A class's chat, questions, reactions and raised hands, live: the page
   renders what's saved, then private Supabase Broadcast channels bring what
   everyone in the room does (see the *_broadcast.sql migrations). The
   database sends the chat, so authors can't be forged; browsers send
   reactions, which are for show: the saved rows are the true count. Writes
   go straight to the database as the signed-in
   user; Row Level Security decides what they may do. */
export function useClassFeed(opts: {
  sessionId: string;
  viewerId: string;
  instructorIds: string[];
  timeZone: string;
  initialChat: ChatMessage[];
  /* Students see the chat from when they joined. */
  chatSince?: string;
  /* Someone else reacted. Not called for every one in a burst. */
  onReaction?: (kind: ReactionKind, mine: boolean) => void;
  onHands?: () => void;
}) {
  const { sessionId, viewerId, timeZone, chatSince } = opts;
  const [messages, setMessages] = useState(opts.initialChat);
  const [error, setError] = useState("");
  const instructors = useRef(new Set(opts.instructorIds));
  const onReaction = useRef(opts.onReaction);
  const onHands = useRef(opts.onHands);
  const watchHands = Boolean(opts.onHands);
  /* Messages that arrived while the saved ones are being read, and deleted ones. */
  const fresh = useRef(new Set<string>());
  const deleted = useRef(new Set<string>());
  /* The reactions channel once joined, and when recent reactions were seen. */
  const reactions = useRef<RealtimeChannel | null>(null);
  const recent = useRef<number[]>([]);
  // Keep the latest callbacks without resubscribing to Realtime.
  useEffect(() => {
    onReaction.current = opts.onReaction;
    onHands.current = opts.onHands;
  });

  const toMessage = useCallback(
    (r: Row): ChatMessage => ({
      id: r.id,
      userId: r.user_id,
      author: r.author?.name ? shortName(r.author.name) : "A classmate",
      time: new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(new Date(r.created_at)),
      body: r.body,
      role: r.user_id === viewerId ? "you" : isStaff(r.author) || instructors.current.has(r.user_id) ? "instructor" : undefined,
      question: r.is_question,
      answered: Boolean(r.answered_at),
    }),
    [timeZone, viewerId],
  );

  const add = useCallback((message: ChatMessage) => {
    fresh.current.add(message.id);
    setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
  }, []);

  useEffect(() => {
    const supabase = browserClient();
    let left = false;
    let channel: RealtimeChannel | null = null;

    // On joining, and again after a lost connection: broadcasts sent in
    // between never arrive, so read what was saved.
    async function catchUp() {
      fresh.current = new Set();
      let query = supabase
        .from("chat_messages")
        .select(COLUMNS)
        .eq("session_id", sessionId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(CHAT_LIMIT);
      if (chatSince) query = query.gte("created_at", chatSince);
      const { data } = await query;
      if (left || !data) return;
      const saved = (data as unknown as Row[]).reverse().map(toMessage);
      const arrived = new Set(fresh.current);
      setMessages((list) => mergeChat(list, saved, arrived, deleted.current));
    }

    void supabase.realtime.setAuth().then(() => {
      if (left) return;
      channel = supabase
        .channel(`chat:${sessionId}`, { config: { private: true } })
        .on("broadcast", { event: "message" }, ({ payload }) => add(toMessage(payload as Row)))
        .on("broadcast", { event: "change" }, ({ payload }) => {
          const change = payload as { id: string; answered: boolean; deleted: boolean };
          if (change.deleted) deleted.current.add(change.id);
          setMessages((list) =>
            change.deleted
              ? list.filter((m) => m.id !== change.id)
              : list.map((m) => (m.id === change.id ? { ...m, answered: change.answered } : m)),
          );
        })
        .subscribe((status) => {
          if (!left && status === "SUBSCRIBED") void catchUp();
        });
    });

    return () => {
      left = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [sessionId, chatSince, toMessage, add]);

  // Joining and raised hands: only the instructor's room watches these.
  useEffect(() => {
    if (!watchHands) return;
    const supabase = browserClient();
    const channel = supabase
      .channel(`class-${sessionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "attendance", filter: `session_id=eq.${sessionId}` },
        () => onHands.current?.(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sessionId, watchHands]);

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
        .select(COLUMNS)
        .single();
      if (insertError || !data) {
        setError(
          insertError?.message.includes("chat_too_fast")
            ? "You're sending messages too quickly. Wait a few seconds, then try again."
            : "Your message wasn't sent. Try again.",
        );
        return false;
      }
      setError("");
      add(toMessage(data as unknown as Row));
      return true;
    },
    [sessionId, viewerId, toMessage, add],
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
