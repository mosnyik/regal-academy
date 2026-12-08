import "server-only";
import { createClient } from "@/lib/supabase/server";

/* A cohort's live classes, as the signed-in user may see them (RLS), and
   the time helpers the pages share. Times are stored in UTC and shown in the
   cohort's time zone. */

export type ClassSession = {
  id: string;
  week: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: "scheduled" | "live" | "ended" | "cancelled";
  instructorId: string | null;
  instructor: string | null;
  moduleId: string | null;
  /* The class's Mux playback ID once a stream exists. */
  playbackId: string | null;
  startedAt: Date | null;
  endedAt: Date | null;
};

type SessionRow = {
  id: string;
  week: number;
  title: string;
  starts_at: string;
  ends_at: string;
  status: ClassSession["status"];
  instructor_id: string | null;
  module_id: string | null;
  mux_playback_id: string | null;
  started_at: string | null;
  ended_at: string | null;
};

export async function cohortSessions(cohortId: string): Promise<ClassSession[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select("id, week, title, starts_at, ends_at, status, instructor_id, module_id, mux_playback_id, started_at, ended_at")
    .eq("cohort_id", cohortId)
    .neq("status", "cancelled")
    .order("starts_at");
  if (error) throw error;
  const rows = (data ?? []) as SessionRow[];
  const names = await namesOf(rows.map((r) => r.instructor_id));
  return rows.map((r) => ({
    id: r.id,
    week: r.week,
    title: r.title,
    startsAt: new Date(r.starts_at),
    endsAt: new Date(r.ends_at),
    status: r.status,
    instructorId: r.instructor_id,
    instructor: r.instructor_id ? (names.get(r.instructor_id) ?? null) : null,
    moduleId: r.module_id,
    playbackId: r.mux_playback_id,
    startedAt: r.started_at ? new Date(r.started_at) : null,
    endedAt: r.ended_at ? new Date(r.ended_at) : null,
  }));
}

/* Display names for user ids, through the people view (names, not emails). */
export async function namesOf(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const names = new Map<string, string>();
  if (unique.length === 0) return names;
  const supabase = await createClient();
  const { data } = await supabase.from("people").select("id, name").in("id", unique);
  for (const p of data ?? []) names.set(p.id, p.name);
  return names;
}

/* Has this class finished? Ended by the instructor, or past its end time. */
export function isOver(s: ClassSession, now: Date) {
  return s.status === "ended" || (s.status !== "live" && s.endsAt <= now);
}

/* The class to show as "next": the live one, else the first not yet over. */
export function nextSession(sessions: ClassSession[], now: Date) {
  return sessions.find((s) => s.status === "live") ?? sessions.find((s) => !isOver(s, now)) ?? null;
}

/* The class a student can join now: live, or opening within 10 minutes
   (the architecture doc). */
export function joinableSession(sessions: ClassSession[], now: Date) {
  return (
    sessions.find((s) => s.status === "live") ??
    sessions.find((s) => !isOver(s, now) && s.startsAt.getTime() - now.getTime() <= 10 * 60_000)
  );
}

/* ---------------------------------------------------------------- Time */

/* YYYY-MM-DD of an instant in a time zone. */
export function dayIn(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function sameDay(a: Date, b: Date, timeZone: string) {
  return dayIn(a, timeZone) === dayIn(b, timeZone);
}

export function format(date: Date, timeZone: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).format(date);
}

/* "7:00 PM" */
export function clock(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(date);
}

/* "7:00 to 10:00 PM", or "11:00 AM to 1:00 PM" across noon. */
export function timeRange(start: Date, end: Date, timeZone: string) {
  const a = clock(start, timeZone);
  const b = clock(end, timeZone);
  const [aTime, aHalf] = a.split(" ");
  const [, bHalf] = b.split(" ");
  return aHalf === bHalf ? `${aTime} to ${b}` : `${a} to ${b}`;
}

/* "Thu, 28 Jan" */
export function shortDate(date: Date, timeZone: string) {
  return format(date, timeZone, { weekday: "short", day: "numeric", month: "short" }).replace(/^(\w+) /, "$1, ");
}

/* "Eastern Time" */
export function zoneName(timeZone: string, at = new Date()) {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longGeneric" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName");
  return part?.value ?? timeZone;
}

/* "2h 14m", "3 days", "12m" */
export function until(from: Date, to: Date) {
  const minutes = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60_000));
  if (minutes >= 48 * 60) return `${Math.round(minutes / (24 * 60))} days`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
