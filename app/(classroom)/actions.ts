"use server";

import { getViewer, requireStaff } from "@/lib/auth";
import { createClassStream, endClassStream, mux, muxConfigured, playbackTokens, RTMP_URL } from "@/lib/mux";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Playback } from "./types";

/* Server actions for the live rooms. Video tokens and stream keys never
   reach a browser that isn't allowed them. */

/* Tokens for watching a class, for anyone who may see it (RLS on sessions:
   staff, or a student of its cohort). Null until the class has a stream. */
export async function classPlayback(sessionId: string): Promise<Playback> {
  const viewer = await getViewer();
  if (!viewer || !muxConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("sessions").select("mux_playback_id, status").eq("id", sessionId).maybeSingle();
  if (!data?.mux_playback_id || data.status === "ended" || data.status === "cancelled") return null;
  return { playbackId: data.mux_playback_id, tokens: await playbackTokens(data.mux_playback_id) };
}

/* May this staff member run this class? Its instructor, or an admin. */
async function teachable(sessionId: string) {
  const me = await requireStaff("teach");
  const db = adminClient();
  const { data: session } = await db
    .from("sessions")
    .select("id, instructor_id, status, mux_live_stream_id, mux_playback_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return null;
  if (me.role === "instructor" && session.instructor_id !== me.id) return null;
  return { me, session, db };
}

export type Broadcast =
  | { ok: true; rtmpUrl: string; streamKey: string; playbackId: string }
  | { ok: false; error: string };

/* The class's RTMP details for OBS, making its Mux live stream the first
   time. The stream key is a secret: shown to the instructor only. */
export async function prepareBroadcast(sessionId: string): Promise<Broadcast> {
  if (!muxConfigured()) return { ok: false, error: "Video isn't set up yet: the Mux keys are missing (see .env.example)." };
  const found = await teachable(sessionId);
  if (!found) return { ok: false, error: "You can't teach this class." };
  const { me, session, db } = found;
  if (session.status === "ended" || session.status === "cancelled") {
    return { ok: false, error: "This class is over." };
  }

  if (session.mux_live_stream_id && session.mux_playback_id) {
    const { data: key } = await db.from("stream_keys").select("stream_key").eq("session_id", sessionId).maybeSingle();
    if (key) return { ok: true, rtmpUrl: RTMP_URL, streamKey: key.stream_key, playbackId: session.mux_playback_id };
  }

  try {
    const stream = await createClassStream(sessionId);
    const { error } = await db
      .from("sessions")
      .update({ mux_live_stream_id: stream.id, mux_playback_id: stream.playbackId })
      .eq("id", sessionId)
      .is("mux_live_stream_id", null);
    if (error) throw error;
    await db.from("stream_keys").upsert({ session_id: sessionId, stream_key: stream.streamKey });
    await db.from("audit_log").insert({ actor_id: me.id, action: "stream_created", target: sessionId });
    return { ok: true, rtmpUrl: RTMP_URL, streamKey: stream.streamKey, playbackId: stream.playbackId };
  } catch {
    return { ok: false, error: "Mux didn't create the stream. Try again in a moment." };
  }
}

/* Ends the class for everyone: the stream stops, the recording is
   finished, and the stream is disabled so it can't be reused. */
export async function endClass(sessionId: string): Promise<{ ok: boolean; error?: string }> {
  const found = await teachable(sessionId);
  if (!found) return { ok: false, error: "You can't end this class." };
  const { me, session, db } = found;
  if (session.mux_live_stream_id && muxConfigured()) {
    try {
      await endClassStream(session.mux_live_stream_id);
      await mux().video.liveStreams.disable(session.mux_live_stream_id);
    } catch {
      // Ending the class in the database still matters; Mux ends the stream
      // itself after the reconnect window.
    }
  }
  const now = new Date().toISOString();
  await db
    .from("sessions")
    .update({ status: "ended", ended_at: now, started_at: session.status === "scheduled" ? now : undefined })
    .eq("id", sessionId);
  await db.from("stream_keys").delete().eq("session_id", sessionId);
  await db.from("audit_log").insert({ actor_id: me.id, action: "class_ended", target: sessionId });
  return { ok: true };
}

const captureText = {
  printscreen: "Pressed Print Screen during class",
  hidden: "Left the class tab while the video played",
} as const;

/* Logs a likely capture attempt for the admins' Students page (audit_log,
   target = the student). At most one a minute per student. */
export async function reportCapture(sessionId: string, kind: keyof typeof captureText) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "student") return;
  const db = adminClient();
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await db
    .from("audit_log")
    .select("id", { count: "exact", head: true })
    .eq("actor_id", viewer.id)
    .eq("action", "capture_alert")
    .gte("created_at", since);
  if (count) return;
  await db
    .from("audit_log")
    .insert({ actor_id: viewer.id, action: "capture_alert", target: viewer.id, meta: { kind, session: sessionId, what: captureText[kind] } });
}
