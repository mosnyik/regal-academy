"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useFullscreen } from "./useFullscreen";
import { Icons } from "@/components/Icons";
import { ButtonLink, Logo } from "@/components/ui";
import type { ChatMessage, liveClass as LiveClassData } from "@/lib/mock";

type Props = {
  liveClass: typeof LiveClassData;
  initialChat: ChatMessage[];
  viewer: { name: string; email: string };
};

const reactions = [
  { kind: "thumbsUp", label: "Thumbs up" },
  { kind: "check", label: "Got it" },
  { kind: "heart", label: "Love this" },
  { kind: "clock", label: "Slow down" },
] as const;

type ReactionKind = (typeof reactions)[number]["kind"];
type FloatingReaction = { id: number; kind: ReactionKind; mine: boolean };

export function LiveClassroom({ liveClass, initialChat, viewer }: Props) {
  const [reactionsOnSlide, setReactionsOnSlide] = useState<FloatingReaction[]>([]);
  const [handRaised, setHandRaised] = useState(false);
  const nextId = useRef(0);
  const stageRef = useRef<HTMLElement>(null);
  const fullscreen = useFullscreen(stageRef);

  function showReaction(kind: ReactionKind, mine: boolean) {
    const id = nextId.current++;
    setReactionsOnSlide((list) => [...list.slice(-4), { id, kind, mine }]);
    setTimeout(() => setReactionsOnSlide((list) => list.filter((r) => r.id !== id)), 4000);
  }

  // Mock: the rest of the class reacts now and then.
  useEffect(() => {
    const timer = setInterval(() => {
      const pick = reactions[Math.floor(Math.random() * 2)];
      showReaction(pick.kind, false);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  /* Below lg the whole room fits one screen with no page scroll: a compact
     header, the slide as a 16:9 screen share that scales with its width
     (sizes in cqw, container query units), the reaction bar, and the chat
     taking the rest of the height. A phone held sideways ("short" variant,
     see globals.css) puts the chat beside the slide instead. From lg the
     slide fills the stage. */
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ink text-white">
      <header className="flex shrink-0 items-center gap-3 border-b border-line-dark px-4 py-3 lg:gap-8 lg:px-12 lg:py-5">
        <Logo tone="on-dark" className="hidden w-[166px] lg:block" />
        <div className="min-w-0 flex-1 lg:border-l lg:border-line-dark lg:pl-8">
          <h1 className="truncate text-base lg:text-2xl">{liveClass.title}</h1>
          <p className="mt-0.5 truncate text-xs text-on-dark-2 lg:mt-1 lg:text-base">
            <span className="lg:hidden">
              <LiveTimer startSeconds={liveClass.elapsedSeconds} compact /> ·{" "}
            </span>
            Week {liveClass.week} · {liveClass.instructor}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-6">
          <span className="hidden lg:inline-flex">
            <LiveTimer startSeconds={liveClass.elapsedSeconds} />
          </span>
          <p className="hidden items-center gap-2 text-on-dark lg:flex">
            {Icons.users}
            {liveClass.attendees} in class
          </p>
          <ButtonLink href="/live/feedback" variant="outline-dark" className="h-9 px-4 text-sm lg:h-11 lg:px-6 lg:text-[0.95rem]">
            Leave
          </ButtonLink>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col short:flex-row lg:flex-row">
        <main
          ref={stageRef}
          className="flex shrink-0 flex-col justify-center bg-ink p-3 sm:p-5 md:p-8 short:min-w-0 short:flex-1 short:shrink short:p-3 lg:min-h-0 lg:flex-1 lg:shrink lg:justify-start lg:p-12"
        >
          {/* The instructor's shared slide */}
          <section
            aria-label="Shared slide"
            className={
              "relative mx-auto flex aspect-video w-full flex-col overflow-hidden rounded-xl bg-white text-ink [container-type:inline-size] short:max-w-[calc((100dvh-8.5rem)*16/9)] lg:aspect-auto lg:max-w-none lg:min-h-0 lg:flex-1 lg:rounded-2xl " +
              // In full screen on a phone held sideways, keep the whole 16:9 slide on screen.
              (fullscreen.active ? "max-w-[calc((100dvh-6rem)*16/9)]" : "")
            }
          >
            <div className="px-[6cqw] pt-[4cqw] lg:px-[8%] lg:pt-[6%] lg:pb-8">
              <p className="text-[2.6cqw] font-medium text-teal-deep lg:text-base">{liveClass.slide.eyebrow}</p>
              <h2 className="mt-[1.5cqw] max-w-[18ch] text-[4.6cqw] leading-tight font-semibold tracking-[-0.035em] lg:mt-5 lg:text-5xl">
                {liveClass.slide.title}
              </h2>
              <ol className="mt-[2.5cqw] list-decimal space-y-[0.6cqw] pr-[26cqw] pl-[4cqw] text-[2.7cqw] lg:mt-12 lg:space-y-5 lg:pr-0 lg:pl-7 lg:text-2xl">
                {liveClass.slide.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ol>
            </div>

            {/* Watermark: names the viewer on any screenshot or screen recording. */}
            <p
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[18deg] text-[3cqw] tracking-wide whitespace-nowrap text-ink/[0.07] select-none lg:text-2xl"
            >
              {viewer.email} · {liveClass.date} 19:42
            </p>

            {/* Reactions from the class, rising on the slide */}
            <ul
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[3cqw] left-[3cqw] flex flex-col gap-[1.5cqw] lg:bottom-8 lg:left-10 lg:gap-3"
            >
              {reactionsOnSlide.map((r) => (
                <li
                  key={r.id}
                  className={
                    "animate-reaction inline-flex size-[max(28px,8cqw)] items-center justify-center rounded-full lg:size-12 [&_svg]:size-[60%] lg:[&_svg]:size-5 " +
                    (r.mine ? "bg-ink text-white" : "bg-muted-2 text-mint")
                  }
                >
                  {Icons[r.kind]}
                </li>
              ))}
            </ul>

            {/* Instructor camera (placeholder until video is wired up) */}
            <div className="absolute right-[3cqw] bottom-[3cqw] aspect-[4/3] w-[24cqw] rounded-[1.2cqw] bg-ink-2 lg:right-8 lg:bottom-8 lg:w-[min(30%,380px)] lg:rounded-lg">
              <span className="absolute bottom-[1.5cqw] left-[1.5cqw] rounded bg-ink/80 px-[1.5cqw] py-[0.5cqw] text-[2.4cqw] text-white lg:bottom-3 lg:left-3 lg:px-2.5 lg:py-1 lg:text-sm">
                {liveClass.instructor}
              </span>
            </div>
          </section>

          {/* Reaction bar */}
          <div className="mx-auto mt-3 flex w-full gap-2 sm:mt-5 sm:gap-3 md:gap-4 short:mt-3 short:max-w-[calc((100dvh-8.5rem)*16/9)] short:gap-2 lg:mt-8 lg:max-w-none" role="group" aria-label="Reactions">
            {reactions.map((r) => (
              <button
                key={r.kind}
                type="button"
                aria-label={r.label}
                title={r.label}
                onClick={() => showReaction(r.kind, true)}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-dark transition-colors hover:bg-white/10 sm:size-14 short:size-11 lg:size-16"
              >
                {Icons[r.kind]}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={handRaised}
              aria-label={handRaised ? "Lower hand" : "Raise hand"}
              title={handRaised ? "Lower hand" : "Raise hand"}
              onClick={() => setHandRaised((v) => !v)}
              className={
                "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border transition-colors sm:h-14 short:h-11 lg:h-16 " +
                (handRaised
                  ? "border-mint bg-mint px-3.5 font-medium text-ink sm:px-6"
                  : "w-11 border-line-dark hover:bg-white/10 sm:w-14 short:w-11 lg:w-16")
              }
            >
              {Icons.hand}
              {handRaised && <span className="hidden sm:inline">Hand raised</span>}
            </button>

            {fullscreen.supported && (
              <button
                type="button"
                aria-pressed={fullscreen.active}
                aria-label={fullscreen.active ? "Exit full screen" : "Full screen"}
                title={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
                onClick={fullscreen.toggle}
                className="ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-dark transition-colors hover:bg-white/10 sm:size-14 short:size-11 lg:size-16"
              >
                {fullscreen.active ? Icons.collapse : Icons.expand}
              </button>
            )}
          </div>
        </main>

        <ChatPanel initialChat={initialChat} viewerName={viewer.name} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Timer */

function LiveTimer({ startSeconds, compact = false }: { startSeconds: number; compact?: boolean }) {
  const [seconds, setSeconds] = useState(startSeconds);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;

  if (compact) {
    return (
      <span className="text-mint tabular-nums">
        <span className="mr-1.5 inline-block size-1.5 translate-y-[-1px] rounded-full bg-mint" aria-hidden="true" />
        Live<span aria-hidden="true"> {clock}</span>
      </span>
    );
  }

  return (
    <p className="inline-flex h-11 items-center gap-2.5 rounded-full border border-mint/40 px-4 text-mint tabular-nums">
      <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
      <span>
        Live<span aria-hidden="true"> · {clock}</span>
      </span>
    </p>
  );
}

/* ---------------------------------------------------------------- Chat */

type Tab = "chat" | "questions";

function ChatPanel({ initialChat, viewerName }: { initialChat: ChatMessage[]; viewerName: string }) {
  const [messages, setMessages] = useState(initialChat);
  const [tab, setTab] = useState<Tab>("chat");
  const [draft, setDraft] = useState("");
  const [asQuestion, setAsQuestion] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const questions = messages.filter((m) => m.question);
  const shown = tab === "chat" ? messages : questions;

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [shown.length, tab]);

  function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const [first, last = ""] = viewerName.split(/\s+/);
    const now = new Date();
    setMessages((list) => [
      ...list,
      {
        id: `local-${now.getTime()}`,
        author: `${first} ${last.charAt(0)}.`.trim(),
        time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
        body,
        role: "you",
        question: asQuestion,
      },
    ]);
    setDraft("");
    setAsQuestion(false);
  }

  return (
    <aside
      aria-label="Class chat"
      className="flex min-h-0 w-full flex-1 flex-col bg-white text-ink short:w-[min(320px,40vw)] short:flex-none lg:w-[400px] lg:flex-none lg:shrink-0 xl:w-[480px]"
    >
      <div role="tablist" aria-label="Chat views" className="flex shrink-0 gap-8 border-b border-line px-5 pt-3 md:px-7 md:pt-6">
        <TabButton active={tab === "chat"} onClick={() => setTab("chat")}>
          Chat
        </TabButton>
        <TabButton active={tab === "questions"} onClick={() => setTab("questions")}>
          Questions
          <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-teal-soft px-1.5 text-sm text-teal-deep">
            {questions.length}
          </span>
        </TabButton>
      </div>

      <div ref={logRef} role="log" aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 md:space-y-7 md:px-7 md:py-8">
        {shown.length === 0 && <p className="text-muted">No questions yet.</p>}
        {shown.map((m) => (
          <Message key={m.id} message={m} inQuestionsTab={tab === "questions"} />
        ))}
      </div>

      <form
        onSubmit={send}
        className="shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-7 md:pt-6 md:pb-6"
      >
        <div className="flex gap-2.5 md:gap-3">
          <label htmlFor="chat-input" className="sr-only">
            {asQuestion ? "Ask a question" : "Message the class"}
          </label>
          <input
            id="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={asQuestion ? "Ask Coach Debbie a question" : "Message the class"}
            autoComplete="off"
            className="h-12 min-w-0 flex-1 rounded-full border border-line-strong px-5 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none md:h-14 md:px-6"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink-2 disabled:opacity-60 md:size-14"
          >
            {Icons.arrowRight}
          </button>
        </div>
        <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2.5 text-sm text-muted md:mt-4 md:gap-3 md:text-base">
          <input
            type="checkbox"
            checked={asQuestion}
            onChange={(e) => setAsQuestion(e.target.checked)}
            className="size-5 accent-teal"
          />
          Ask as a question
        </label>
      </form>
    </aside>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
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

function Message({ message: m, inQuestionsTab }: { message: ChatMessage; inQuestionsTab: boolean }) {
  if (m.role === "instructor") {
    return (
      <div className="rounded-xl bg-teal-soft px-6 py-5">
        <p className="text-sm font-medium text-teal-deep">
          {m.author} · Instructor · {m.time}
        </p>
        <p className="mt-1.5 leading-relaxed">{m.body}</p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-muted">
        {m.author}
        {m.role === "you" && " (you)"} · {m.time}
      </p>
      <p className="mt-1.5 leading-relaxed">{m.body}</p>
      {m.question && (inQuestionsTab || m.role === "you") && (
        <p className="mt-2.5 flex items-center gap-2 text-sm text-teal-deep">
          {Icons.question}
          {inQuestionsTab ? (m.answered ? "Answered" : "Waiting for an answer") : "Sent as a question"}
        </p>
      )}
    </div>
  );
}
