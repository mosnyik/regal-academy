import { mux } from "@/lib/mux";
import { adminClient } from "@/lib/supabase/admin";

/* Mux webhooks (Settings > Webhooks, URL <APP_URL>/api/mux/webhook). They
   move a class to live when the instructor's broadcast arrives, and keep
   the recordings table in step with Mux's assets. Signed with
   MUX_WEBHOOK_SECRET; anything unsigned is refused. Mux retries until it
   gets a 2xx, so each step is safe to run twice. */
export async function POST(request: Request) {
  const body = await request.text();
  let event;
  try {
    event = await mux().webhooks.unwrap(body, request.headers);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  const db = adminClient();
  const now = new Date().toISOString();

  switch (event.type) {
    case "video.live_stream.active": {
      const { data: session } = await db
        .from("sessions")
        .select("id, started_at")
        .eq("mux_live_stream_id", event.data.id)
        .in("status", ["scheduled", "live"])
        .maybeSingle();
      if (session) {
        await db
          .from("sessions")
          .update({ status: "live", started_at: session.started_at ?? now })
          .eq("id", session.id);
      }
      break;
    }

    case "video.asset.created":
    case "video.asset.ready": {
      const asset = event.data;
      const sessionId = await sessionOf(asset.live_stream_id);
      if (!sessionId) break;
      await db.from("recordings").upsert(
        {
          session_id: sessionId,
          mux_asset_id: asset.id,
          playback_id: asset.playback_ids?.[0]?.id ?? null,
        },
        { onConflict: "mux_asset_id", ignoreDuplicates: false },
      );
      break;
    }

    // The broadcast is over (the instructor ended the class, or stopped
    // and didn't come back within the reconnect window).
    case "video.asset.live_stream_completed": {
      const asset = event.data;
      const sessionId = await sessionOf(asset.live_stream_id);
      if (!sessionId) break;
      await db.from("recordings").upsert(
        {
          session_id: sessionId,
          mux_asset_id: asset.id,
          playback_id: asset.playback_ids?.[0]?.id ?? null,
          status: "ready",
          ended_at: now,
          duration_seconds: asset.duration ? Math.round(asset.duration) : null,
        },
        { onConflict: "mux_asset_id" },
      );
      await db.from("sessions").update({ status: "ended", ended_at: now }).eq("id", sessionId).eq("status", "live");
      break;
    }

    case "video.asset.errored":
      await db.from("recordings").update({ status: "failed" }).eq("mux_asset_id", event.data.id);
      break;

    case "video.asset.deleted":
      await db.from("recordings").delete().eq("mux_asset_id", event.data.id);
      break;
  }

  return new Response("ok");
}

async function sessionOf(liveStreamId: string | undefined) {
  if (!liveStreamId) return null;
  const { data } = await adminClient().from("sessions").select("id").eq("mux_live_stream_id", liveStreamId).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}
