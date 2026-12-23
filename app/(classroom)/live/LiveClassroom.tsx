"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useFullscreen } from "./useFullscreen";
import { LiveTimer, TabButton } from "../shared";
import { classPlayback, reportCapture } from "../actions";
import { ClassVideo } from "../ClassVideo";
import type { ChatMessage, LiveSession, Playback, ReactionKind } from "../types";
import { useClassFeed } from "../useClassFeed";
import { Icons } from "@/components/Icons";
import { ButtonLink, Logo } from "@/components/ui";
import { browserClient } from "@/lib/supabase/browser";

type Props = {
  session: LiveSession & { status: "scheduled" | "live"; startsAtLabel: string; instructorId: string | null };
  initialChat: ChatMessage[];
  chatSince: string;
  initialPlayback: Playback;
  initialHandRaised: boolean;
  viewer: { id: string; name: string };
};

const reactions = [
  { kind: "thumbsUp", label: "Thumbs up" },
  { kind: "check", label: "Got it" },
  { kind: "heart", label: "Love this" },
  { kind: "clock", label: "Slow down" },
] as const;

type FloatingReaction = { id: number; kind: ReactionKind; mine: boolean };

/* The student's live class (design/03-live-class.png): the instructor's
   broadcast from Mux, reactions, a raised hand, and the class chat. The
   page renders what's saved; Supabase Realtime brings the rest, including
   the moment the class goes live or ends. */
export function LiveClassroom({ session, initialChat, chatSince, initialPlayback, initialHandRaised, viewer }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(session.status);
  const [playback, setPlayback] = useState(initialPlayback);
  const [reactionsOnSlide, setReactionsOnSlide] = useState<FloatingReaction[]>([]);
  const [handRaised, setHandRaised] = useState(initialHandRaised);
  const nextId = useRef(0);
  const stageRef = useRef<HTMLElement>(null);
  const fullscreen = useFullscreen(stageRef);

  const showReaction = useCallback((kind: ReactionKind, mine: boolean) => {
    const id = nextId.current++;
    setReactionsOnSlide((list) => [...list.slice(-4), { id, kind, mine }]);
    setTimeout(() => setReactionsOnSlide((list) => list.filter((r) => r.id !== id)), 4000);
  }, []);

  const feed = useClassFeed({
    sessionId: session.id,
    viewerId: viewer.id,
    instructorIds: session.instructorId ? [session.instructorId] : [],
    timeZone: session.timeZone,
    initialChat,
    chatSince,
    onReaction: showReaction,
  });

  // The class going live, or ending, while the page is open.
  useEffect(() => {
    const supabase = browserClient();
    const channel = supabase
      .channel(`session-${session.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${session.id}` },
        ({ new: row }) => {
          const next = (row as { status: string }).status;
          if (next === "ended" || next === "cancelled") router.push("/live/feedback");
          else if (next === "live") setStatus("live");
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.id, router]);

  // A stream that appeared after the page loaded.
  useEffect(() => {
    if (status !== "live" || playback) return;
    let cancelled = false;
    classPlayback(session.id).then((p) => {
      if (!cancelled) setPlayback(p);
    });
    return () => {
      cancelled = true;
    };
  }, [status, playback, session.id]);

  const onCapture = useCallback(
    (kind: "printscreen" | "hidden") => {
      void reportCapture(session.id, kind);
    },
    [session.id],
  );

  function react(kind: ReactionKind) {
    showReaction(kind, true);
    void feed.react(kind);
  }

  function toggleHand() {
    const next = !handRaised;
    setHandRaised(next);
    void feed.setHand(viewer.id, next);
  }

  /* Below lg the whole room fits one screen with no page scroll: a compact
     header, the slide as a 16:9 screen share that scales with its width
     (sizes in cqw, container query units), the reaction bar, and the chat
     taking the rest of the height. A phone held sideways ("short" variant,
     see globals.css) puts the chat beside the slide instead. From lg the
     slide fills the stage. */
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white text-ink">
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3 lg:gap-8 lg:px-12 lg:py-5">
        <Logo className="hidden w-[166px] lg:block" />
        <div className="min-w-0 flex-1 lg:border-l lg:border-line lg:pl-8">
          <h1 className="truncate text-base lg:text-2xl">{session.title}</h1>
          <p className="mt-0.5 truncate text-xs text-muted lg:mt-1 lg:text-base">
            {status === "live" && (
              <span className="lg:hidden">
                <LiveTimer startSeconds={session.elapsedSeconds} compact /> ·{" "}
              </span>
            )}
            {session.week ? `Week ${session.week} · ` : ""}
            {session.instructor}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-6">
          {status === "live" ? (
            <span className="hidden lg:inline-flex">
              <LiveTimer startSeconds={session.elapsedSeconds} />
            </span>
          ) : (
            <p className="hidden text-muted lg:block">Starts {session.startsAtLabel}</p>
          )}
          <ButtonLink href="/live/feedback" variant="outline" className="h-9 px-4 text-sm lg:h-11 lg:px-6 lg:text-[0.95rem]">
            Leave
          </ButtonLink>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col short:flex-row lg:flex-row">
        <main
          ref={stageRef}
          className="flex shrink-0 flex-col justify-center bg-surface p-3 sm:p-5 md:p-8 short:min-w-0 short:flex-1 short:shrink short:p-3 lg:min-h-0 lg:flex-1 lg:shrink lg:justify-start lg:p-12"
        >
          {/* The instructor's shared slide */}
          <section
            aria-label="Class video"
            className={
              "relative mx-auto flex aspect-video w-full flex-col overflow-hidden rounded-xl border border-line bg-white text-ink shadow-sm [container-type:inline-size] short:max-w-[calc((100dvh-8.5rem)*16/9)] lg:aspect-auto lg:max-w-none lg:min-h-0 lg:flex-1 lg:rounded-2xl " +
              // In full screen on a phone held sideways, keep the whole 16:9 slide on screen.
              (fullscreen.active ? "max-w-[calc((100dvh-6rem)*16/9)]" : "")
            }
          >
            {status === "live" && playback ? (
              <ClassVideo playback={playback} live title={session.title} viewerId={viewer.id} onCapture={onCapture} />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-[1.5cqw] px-[6cqw] text-center lg:gap-3">
                <p className="font-display text-[5cqw] lg:text-4xl">
                  {status === "live" ? "Connecting to the class…" : `Class starts ${session.startsAtLabel}`}
                </p>
                <p className="text-[2.4cqw] text-muted lg:text-lg">
                  {status === "live"
                    ? "The video appears in a moment."
                    : `The video appears here when ${session.instructor ?? "your instructor"} goes live. Say hello in the chat.`}
                </p>
              </div>
            )}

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
                    (r.mine ? "bg-teal text-white" : "bg-mint-soft text-teal-deep")
                  }
                >
                  {Icons[r.kind]}
                </li>
              ))}
            </ul>

          </section>

          {/* Reaction bar */}
          <div className="mx-auto mt-3 flex w-full gap-2 sm:mt-5 sm:gap-3 md:gap-4 short:mt-3 short:max-w-[calc((100dvh-8.5rem)*16/9)] short:gap-2 lg:mt-8 lg:max-w-none" role="group" aria-label="Reactions">
            {reactions.map((r) => (
              <button
                key={r.kind}
                type="button"
                aria-label={r.label}
                title={r.label}
                onClick={() => react(r.kind)}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white transition-colors hover:bg-teal-soft sm:size-14 short:size-11 lg:size-16"
              >
                {Icons[r.kind]}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={handRaised}
              aria-label={handRaised ? "Lower hand" : "Raise hand"}
              title={handRaised ? "Lower hand" : "Raise hand"}
              onClick={toggleHand}
              className={
                "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border transition-colors sm:h-14 short:h-11 lg:h-16 " +
                (handRaised
                  ? "border-mint bg-mint px-3.5 font-medium text-ink sm:px-6"
                  : "w-11 border-line-strong bg-white hover:bg-teal-soft sm:w-14 short:w-11 lg:w-16")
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
                className="ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white transition-colors hover:bg-teal-soft sm:size-14 short:size-11 lg:size-16"
              >
                {fullscreen.active ? Icons.collapse : Icons.expand}
              </button>
            )}
          </div>
        </main>

        <ChatPanel
          messages={feed.messages}
          error={feed.error}
          send={feed.send}
          instructor={session.instructor ?? "your instructor"}
        />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Chat */

type Tab = "chat" | "questions";

function ChatPanel({
  messages,
  error,
  send: save,
  instructor,
}: {
  messages: ChatMessage[];
  error: string;
  send: (body: string, question: boolean) => Promise<boolean>;
  instructor: string;
}) {
  const [tab, setTab] = useState<Tab>("chat");
  const [draft, setDraft] = useState("");
  const [asQuestion, setAsQuestion] = useState(false);
  const [sending, setSending] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  const questions = messages.filter((m) => m.question);
  const shown = tab === "chat" ? messages : questions;

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [shown.length, tab]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    if (await save(body, asQuestion)) {
      setDraft("");
      setAsQuestion(false);
    }
    setSending(false);
  }

  return (
    <aside
      aria-label="Class chat"
      className="flex min-h-0 w-full flex-1 flex-col border-line bg-white text-ink short:w-[min(320px,40vw)] short:border-l lg:border-l short:flex-none lg:w-[400px] lg:flex-none lg:shrink-0 xl:w-[480px]"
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
        <p className="text-sm text-muted">
          You see messages from when you joined. The chat closes when class ends, and is kept only with the recording.
        </p>
        {shown.length === 0 && <p className="text-muted">{tab === "chat" ? "No messages yet." : "No questions yet."}</p>}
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
            placeholder={asQuestion ? `Ask ${instructor} a question` : "Message the class"}
            autoComplete="off"
            className="h-12 min-w-0 flex-1 rounded-full border border-line-strong px-5 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none md:h-14 md:px-6"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim() || sending}
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-ink-2 disabled:opacity-60 md:size-14"
          >
            {Icons.arrowRight}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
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
