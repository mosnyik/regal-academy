"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { liveClass as LiveClassData } from "@/lib/mock";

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

/* ---------------------------------------------------------------- Slide */

/* The shared slide's text. Below lg it scales with the slide's width (cqw),
   so the parent must set [container-type:inline-size]. The list leaves room
   on the right for the camera tile in the slide's corner. */
export function SlideContent({ slide }: { slide: (typeof LiveClassData)["slide"] }) {
  return (
    <div className="px-[6cqw] pt-[4cqw] lg:px-[8%] lg:pt-[6%] lg:pb-8">
      <p className="text-[2.6cqw] font-medium text-teal-deep lg:text-base">{slide.eyebrow}</p>
      <h2 className="mt-[1.5cqw] max-w-[18ch] text-[4.6cqw] leading-tight font-semibold tracking-[-0.035em] lg:mt-5 lg:text-5xl">
        {slide.title}
      </h2>
      <ol className="mt-[2.5cqw] list-decimal space-y-[0.6cqw] pr-[26cqw] pl-[4cqw] text-[2.7cqw] lg:mt-12 lg:space-y-5 lg:pr-[min(30%,380px)] lg:pl-7 lg:text-2xl">
        {slide.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ol>
    </div>
  );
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
