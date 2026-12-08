import "server-only";
import Mux from "@mux/mux-node";

/* Mux carries the live classes and their recordings.

   The instructor broadcasts from OBS (or any RTMP app) to the class's Mux
   live stream; students watch it in Mux Player. Mux records every broadcast
   as an asset. Live and recorded video both play only with short-lived
   signed tokens, and with DRM (Widevine, PlayReady, FairPlay) once
   MUX_DRM_CONFIGURATION_ID is set. DRM is what lets supporting devices
   black out screenshots and screen recordings: per Mux, reliably on
   iPhone and iPad, usually on modern Android, only sometimes in desktop
   Chrome and Edge. The watermark and capture logging cover the rest.

   Env (server only):
     MUX_TOKEN_ID, MUX_TOKEN_SECRET       API access token (Settings > Access Tokens)
     MUX_WEBHOOK_SECRET                   for /api/mux/webhook (Settings > Webhooks)
     MUX_SIGNING_KEY_ID, MUX_SIGNING_KEY  playback signing key; the key is the
                                          base64 private key Mux shows once
     MUX_DRM_CONFIGURATION_ID             Settings > Digital Rights Management,
                                          once Mux enables DRM for the account */

export const RTMP_URL = "rtmps://global-live.mux.com:443/app";

let client: Mux | null = null;

export function muxConfigured() {
  return Boolean(
    process.env.MUX_TOKEN_ID &&
      process.env.MUX_TOKEN_SECRET &&
      process.env.MUX_SIGNING_KEY_ID &&
      process.env.MUX_SIGNING_KEY,
  );
}

export function drmEnabled() {
  return Boolean(process.env.MUX_DRM_CONFIGURATION_ID);
}

export function mux() {
  if (!muxConfigured()) {
    throw new Error(
      "Mux isn't configured: set MUX_TOKEN_ID, MUX_TOKEN_SECRET, MUX_SIGNING_KEY_ID and MUX_SIGNING_KEY.",
    );
  }
  client ??= new Mux({
    tokenId: process.env.MUX_TOKEN_ID,
    tokenSecret: process.env.MUX_TOKEN_SECRET,
    webhookSecret: process.env.MUX_WEBHOOK_SECRET,
    jwtSigningKey: process.env.MUX_SIGNING_KEY_ID,
    jwtPrivateKey: process.env.MUX_SIGNING_KEY,
  });
  return client;
}

/* DRM when the account has it; otherwise signed playback, so video still
   never plays without a token from us. */
function playbackPolicies() {
  const drm = process.env.MUX_DRM_CONFIGURATION_ID;
  return drm
    ? { advanced_playback_policies: [{ policy: "drm" as const, drm_configuration_id: drm }] }
    : { playback_policies: ["signed" as const] };
}

/* A new live stream for one class. passthrough carries the session id so
   webhooks can find the class. Recordings get the same protection; DRM
   needs "plus" quality on assets. */
export async function createClassStream(sessionId: string) {
  const stream = await mux().video.liveStreams.create({
    ...playbackPolicies(),
    passthrough: sessionId,
    latency_mode: "low",
    // Keep the same recording if the instructor's connection drops briefly.
    reconnect_window: 60,
    max_continuous_duration: 6 * 60 * 60,
    new_asset_settings: {
      ...playbackPolicies(),
      passthrough: sessionId,
      video_quality: drmEnabled() ? "plus" : "basic",
    },
  });
  const playbackId = stream.playback_ids?.[0]?.id;
  if (!playbackId) throw new Error("Mux returned a live stream without a playback ID.");
  return { id: stream.id, streamKey: stream.stream_key, playbackId };
}

/* Tells Mux the class is over: the stream ends now rather than after the
   reconnect window, and the recording is finished. */
export async function endClassStream(liveStreamId: string) {
  await mux().video.liveStreams.complete(liveStreamId);
}

export type PlaybackTokens = { playback: string; drm?: string; thumbnail: string };

/* Tokens for Mux Player. Short-lived: a page asks for new ones each visit,
   and a token that runs out mid-class stops playback, so they last the
   class plus a margin. */
export async function playbackTokens(playbackId: string, expiration = "6h"): Promise<PlaybackTokens> {
  const jwt = mux().jwt;
  const [playback, thumbnail, drm] = await Promise.all([
    jwt.signPlaybackId(playbackId, { type: "video", expiration }),
    jwt.signPlaybackId(playbackId, { type: "thumbnail", expiration }),
    drmEnabled() ? jwt.signDrmLicense(playbackId, { expiration }) : Promise.resolve(undefined),
  ]);
  return { playback, thumbnail, ...(drm ? { drm } : {}) };
}
