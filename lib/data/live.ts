import "server-only";
import { CHAT_LIMIT } from "@/app/(classroom)/mergeChat";
import type { ChatMessage } from "@/app/(classroom)/types";
import { shortName } from "@/lib/names";
import { createClient } from "@/lib/supabase/server";
import { namesOf } from "./classes";

/* What the live rooms load when they open. Later changes stream in through
   Supabase Realtime (app/(classroom)/useClassFeed.ts). */

export async function classChat(opts: {
  sessionId: string;
  viewerId: string;
  instructorIds: string[];
  timeZone: string;
  /* Only messages from this time on: a student sees the chat from when they joined. */
  since?: string;
  /* The whole chat, for the recording, instead of the latest messages. */
  all?: boolean;
}): Promise<ChatMessage[]> {
  const supabase = await createClient();
  const page = (from: number, size: number) => {
    const query = supabase
      .from("chat_messages")
      .select("id, user_id, body, is_question, answered_at, created_at, author:people!user_id(name, role)")
      .eq("session_id", opts.sessionId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + size - 1);
    return opts.since ? query.gte("created_at", opts.since) : query;
  };
  const size = opts.all ? 1000 : CHAT_LIMIT; // Supabase returns at most 1,000 rows at a time.
  let data = (await page(0, size)).data ?? [];
  for (let last = data.length; opts.all && last === size; ) {
    const more = (await page(data.length, size)).data ?? [];
    data = [...data, ...more];
    last = more.length;
  }
  const rows = data.reverse().map((r) => ({ ...r, author: r.author as unknown as { name: string; role: string } | null }));
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: opts.timeZone, hour: "2-digit", minute: "2-digit" });
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    author: shortName(r.author?.name ?? "A classmate"),
    time: time.format(new Date(r.created_at)),
    body: r.body,
    role: r.user_id === opts.viewerId ? "you" : opts.instructorIds.includes(r.user_id) || (r.author && r.author.role !== "student") ? "instructor" : undefined,
    question: r.is_question,
    answered: Boolean(r.answered_at),
  }));
}

export type Attendee = { id: string; name: string; handRaised: boolean };

/* Students who opened the class, hands raised first. Staff only (RLS). */
export async function classAttendees(sessionId: string): Promise<Attendee[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select("user_id, hand_raised_at, joined_at")
    .eq("session_id", sessionId)
    .order("joined_at");
  const rows = data ?? [];
  const names = await namesOf(rows.map((r) => r.user_id as string));
  return rows.map((r) => ({ id: r.user_id, name: names.get(r.user_id) ?? "Student", handRaised: Boolean(r.hand_raised_at) }));
}

/* "Got it" and "slow down" counts for the instructor's pulse. */
export async function classPulse(sessionId: string) {
  const supabase = await createClient();
  const count = async (kind: string) => {
    const { count } = await supabase
      .from("reactions")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId)
      .eq("kind", kind);
    return count ?? 0;
  };
  const [gotIt, slowDown] = await Promise.all([count("check"), count("clock")]);
  return { gotIt, slowDown };
}
