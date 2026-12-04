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

  return (
    <div className="flex min-h-screen flex-col bg-ink text-white lg:h-screen lg:overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-8 gap-y-4 border-b border-line-dark px-5 py-5 md:px-12">
        <Logo tone="on-dark" className="w-[140px] md:w-[166px]" />
        <div className="min-w-0 flex-1 border-line-dark md:border-l md:pl-8">
          <h1 className="truncate text-lg md:text-2xl">{liveClass.title}</h1>
          <p className="mt-1 text-sm text-on-dark-2 md:text-base">
            Week {liveClass.week} · {liveClass.instructor}
          </p>
        </div>
        <div className="flex items-center gap-4 md:gap-6">
          <LiveTimer startSeconds={liveClass.elapsedSeconds} />
          <p className="hidden items-center gap-2 text-on-dark sm:flex">
            {Icons.users}
            {liveClass.attendees} in class
          </p>
          <ButtonLink href="/dashboard" variant="outline-dark">
            Leave
          </ButtonLink>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <main ref={stageRef} className="flex flex-1 flex-col bg-ink p-5 md:p-12 lg:min-h-0">
          {/* The instructor's shared slide */}
          <section
            aria-label="Shared slide"
            className="relative flex flex-1 flex-col overflow-hidden rounded-2xl bg-white text-ink lg:min-h-0"
          >
            <div className="px-7 pt-10 pb-8 md:px-[8%] md:pt-[6%]">
              <p className="font-medium text-teal-deep">{liveClass.slide.eyebrow}</p>
              <h2 className="mt-5 max-w-[18ch] text-3xl leading-tight font-semibold tracking-[-0.035em] md:text-5xl">
                {liveClass.slide.title}
              </h2>
              <ol className="mt-8 list-decimal space-y-3 pl-7 text-lg md:mt-12 md:space-y-5 md:text-2xl">
                {liveClass.slide.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ol>
            </div>

            {/* Watermark: names the viewer on any screenshot or screen recording. */}
            <p
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-[18deg] text-xl tracking-wide whitespace-nowrap text-ink/[0.07] select-none md:text-2xl"
            >
              {viewer.email} · {liveClass.date} 19:42
            </p>

            {/* Reactions from the class, rising on the slide */}
            <ul aria-hidden="true" className="pointer-events-none absolute bottom-6 left-6 flex flex-col gap-3 md:bottom-8 md:left-10">
              {reactionsOnSlide.map((r) => (
                <li
                  key={r.id}
                  className={
                    "animate-reaction inline-flex size-12 items-center justify-center rounded-full " +
                    (r.mine ? "bg-ink text-white" : "bg-muted-2 text-mint")
                  }
                >
                  {Icons[r.kind]}
                </li>
              ))}
            </ul>

            {/* Instructor camera (placeholder until video is wired up) */}
            <div className="relative mx-6 mt-auto mb-6 ml-auto aspect-[4/3] w-44 rounded-lg bg-ink-2 md:absolute md:right-8 md:bottom-8 md:m-0 md:w-[min(30%,380px)]">
              <span className="absolute bottom-3 left-3 rounded bg-ink/80 px-2.5 py-1 text-sm text-white">
                {liveClass.instructor}
              </span>
            </div>
          </section>

          {/* Reaction bar */}
          <div className="mt-6 flex flex-wrap gap-3 md:mt-8 md:gap-4" role="group" aria-label="Reactions">
            {reactions.map((r) => (
              <button
                key={r.kind}
                type="button"
                aria-label={r.label}
                title={r.label}
                onClick={() => showReaction(r.kind, true)}
                className="inline-flex size-14 items-center justify-center rounded-full border border-line-dark transition-colors hover:bg-white/10 md:size-16"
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
                "inline-flex h-14 items-center justify-center gap-2 rounded-full border transition-colors md:h-16 " +
                (handRaised
                  ? "border-mint bg-mint px-6 font-medium text-ink"
                  : "w-14 border-line-dark hover:bg-white/10 md:w-16")
              }
            >
              {Icons.hand}
              {handRaised && "Hand raised"}
            </button>

            {fullscreen.supported && (
              <button
                type="button"
                aria-pressed={fullscreen.active}
                aria-label={fullscreen.active ? "Exit full screen" : "Full screen"}
                title={fullscreen.active ? "Exit full screen (F)" : "Full screen (F)"}
                onClick={fullscreen.toggle}
                className="ml-auto inline-flex size-14 items-center justify-center rounded-full border border-line-dark transition-colors hover:bg-white/10 md:size-16"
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

function LiveTimer({ startSeconds }: { startSeconds: number }) {
  const [seconds, setSeconds] = useState(startSeconds);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;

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
      className="flex h-[640px] w-full flex-col bg-white text-ink lg:h-auto lg:min-h-0 lg:w-[400px] lg:shrink-0 xl:w-[480px]"
    >
      <div role="tablist" aria-label="Chat views" className="flex gap-8 border-b border-line px-7 pt-6">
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

      <div ref={logRef} role="log" aria-live="polite" className="flex-1 space-y-7 overflow-y-auto px-7 py-8">
        {shown.length === 0 && <p className="text-muted">No questions yet.</p>}
        {shown.map((m) => (
          <Message key={m.id} message={m} inQuestionsTab={tab === "questions"} />
        ))}
      </div>

      <form onSubmit={send} className="border-t border-line px-7 pt-6 pb-6">
        <div className="flex gap-3">
          <label htmlFor="chat-input" className="sr-only">
            {asQuestion ? "Ask a question" : "Message the class"}
          </label>
          <input
            id="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={asQuestion ? "Ask Coach Debbie a question" : "Message the class"}
            autoComplete="off"
            className="h-14 min-w-0 flex-1 rounded-full border border-line-strong px-6 placeholder:text-muted-2 focus:border-teal focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink-2 disabled:opacity-60"
          >
            {Icons.arrowRight}
          </button>
        </div>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-3 text-muted">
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
