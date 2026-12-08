"use client";

import MuxPlayer from "@mux/mux-player-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Playback } from "./types";

/* A class video in Mux Player: the live stream, or a recording. It plays
   only with the signed (and, once enabled, DRM) tokens from the server.

   Capture deterrence on top of DRM, per the architecture doc: Regal's
   website as a watermark on the picture, and the picture blanks while the
   tab is hidden or the window isn't focused. `onCapture` hears about
   Print Screen and hiding the tab, so the page can log them. */
export function ClassVideo({
  playback,
  live,
  title,
  viewerId,
  onCapture,
}: {
  playback: NonNullable<Playback>;
  live: boolean;
  title: string;
  viewerId: string;
  onCapture?: (kind: "printscreen" | "hidden") => void;
}) {
  const away = useAway();
  const [snapped, setSnapped] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "PrintScreen") return;
      setSnapped(true);
      setTimeout(() => setSnapped(false), 1500);
      onCapture?.("printscreen");
    }
    function onHidden() {
      if (document.visibilityState === "hidden") onCapture?.("hidden");
    }
    window.addEventListener("keyup", onKey);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("keyup", onKey);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [onCapture]);

  const blank = away || snapped;

  return (
    <div className="relative size-full bg-ink [container-type:inline-size]" onContextMenu={(e) => e.preventDefault()}>
      <MuxPlayer
        playbackId={playback.playbackId}
        tokens={playback.tokens}
        streamType={live ? "ll-live" : "on-demand"}
        autoPlay={live ? "any" : false}
        accentColor="#028090"
        metadata={{ video_title: title, viewer_user_id: viewerId }}
        disablePictureInPicture
        className={"size-full transition-opacity " + (blank ? "opacity-0" : "")}
        style={{ aspectRatio: "16 / 9", height: "100%", width: "100%" }}
      />

      {/* Watermark: marks any screenshot or screen recording with Regal's website. */}
      <p
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[18deg] text-[3cqw] tracking-wide whitespace-nowrap text-white/[0.12] select-none lg:text-2xl"
      >
        regalcyberacademy.com
      </p>

      {blank && (
        <div className="absolute inset-0 flex items-center justify-center bg-ink px-6 text-center text-white">
          <p className="max-w-sm">The video pauses while this window isn&apos;t in front. Click here to come back.</p>
        </div>
      )}
    </div>
  );
}

/* True while the tab is hidden or the window has lost focus. */
function useAway() {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("visibilitychange", onChange);
      window.addEventListener("blur", onChange);
      window.addEventListener("focus", onChange);
      return () => {
        document.removeEventListener("visibilitychange", onChange);
        window.removeEventListener("blur", onChange);
        window.removeEventListener("focus", onChange);
      };
    },
    () => document.visibilityState === "hidden" || !document.hasFocus(),
    () => false,
  );
}
