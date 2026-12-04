"use client";

import { useCallback, useEffect, useSyncExternalStore, type RefObject } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

const noSubscribe = () => () => {};

/* Puts one element into the browser's full screen and tracks whether it is
   there. `supported` is false on the server and where the browser does not
   allow it (iPhone Safari only allows video elements). Press F to toggle,
   except while typing; Esc leaves, as the browser provides. */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const supported = useSyncExternalStore(noSubscribe, () => document.fullscreenEnabled, () => false);
  const active = useSyncExternalStore(
    subscribe,
    () => document.fullscreenElement !== null && document.fullscreenElement === ref.current,
    () => false,
  );

  const toggle = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      ref.current?.requestFullscreen().catch(() => {
        // Refused (for example, not started by a click): stay as we are.
      });
    }
  }, [ref]);

  useEffect(() => {
    if (!supported) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "f" && e.key !== "F") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true']")) return;
      e.preventDefault();
      toggle();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [supported, toggle]);

  return { supported, active, toggle };
}
