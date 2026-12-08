"use client";

import { useEffect, useState, type ReactNode } from "react";

/* Pieces shared by the student classroom (/live) and the instructor's room
   (/staff/live). */

/* ---------------------------------------------------------------- Timer */

export function LiveTimer({ startSeconds, compact = false }: { startSeconds: number; compact?: boolean }) {
  const [seconds, setSeconds] = useState(startSeconds);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const clock = formatClock(seconds);

  if (compact) {
    return (
      <span className="font-medium text-teal-deep tabular-nums">
        <span className="mr-1.5 inline-block size-1.5 translate-y-[-1px] rounded-full bg-mint" aria-hidden="true" />
        Live<span aria-hidden="true"> {clock}</span>
      </span>
    );
  }

  return (
    <p className="inline-flex h-11 items-center gap-2.5 rounded-full border border-teal/30 bg-teal-soft px-4 font-medium text-teal-deep tabular-nums">
      <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
      <span>
        Live<span aria-hidden="true"> · {clock}</span>
      </span>
    </p>
  );
}

export function formatClock(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

/* ---------------------------------------------------------------- Panel tabs */

export function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={
        "-mb-px inline-flex items-center border-b-2 pb-4 transition-colors " +
        (active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")
      }
    >
      {children}
    </button>
  );
}
