"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Icons } from "@/components/Icons";
import { Avatar, Button, ButtonLink, Logo } from "@/components/ui";
import { browserClient } from "@/lib/supabase/browser";
import { classPlayback, endClass as endClassAction, prepareBroadcast, type Broadcast } from "../../actions";
import { ClassVideo } from "../../ClassVideo";
import { LiveTimer, TabButton, formatClock } from "../../shared";
import type { ChatMessage, LiveSession, Playback, ReactionKind } from "../../types";
import { useClassFeed } from "../../useClassFeed";

type Person = { id: string; name: string; handRaised: boolean };

type Props = {
  session: LiveSession & { status: "scheduled" | "live"; startsAtLabel: string };
  instructor: { id: string; name: string };
  initialChat: ChatMessage[];
  initialPeople: Person[];
  initialPulse: { gotIt: number; slowDown: number };
  initialPlayback: Playback;
};

/* The instructor's side of the live class (design/08-instructor-live-room.png).
   Video goes through Mux: the instructor broadcasts camera, microphone and
   screen from OBS (or any RTMP app) with the stream settings shown here,
   and Mux records the whole broadcast. The stage previews the class as
   students see it, a few seconds behind. Questions, chat, hands and
   reactions come live from Supabase. Below lg it stacks like the student
   room: header, stage, pulse, then the panel taking the rest of the height. */
export function TeachingRoom({ session, instructor, initialChat, initialPeople, initialPulse, initialPlayback }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(session.status);
  const [playback, setPlayback] = useState(initialPlayback);
  const [people, setPeople] = useState(initialPeople);
  const [pulse, setPulse] = useState(initialPulse);
  const [ended, setEnded] = useState<{ seconds: number } | null>(null);
  const [ending, startEnding] = useTransition();
  const [endError, setEndError] = useState("");
  const startedAt = useRef(0);
  const confirmRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    startedAt.current = Date.now() - session.elapsedSeconds * 1000;
  }, [session.elapsedSeconds]);

  const reloadPeople = useCallback(async () => {
    const supabase = browserClient();
    const { data } = await supabase
      .from("attendance")
      .select("user_id, hand_raised_at")
      .eq("session_id", session.id)
      .order("joined_at");
    const rows = data ?? [];
    const unknown = rows.map((r) => r.user_id as string).filter((id) => !people.some((p) => p.id === id));
    const names = new Map(people.map((p) => [p.id, p.name]));
    if (unknown.length > 0) {
      const { data: found } = await supabase.from("people").select("id, name").in("id", unknown);
      for (const p of found ?? []) names.set(p.id, p.name);
    }
    setPeople(rows.map((r) => ({ id: r.user_id, name: names.get(r.user_id) ?? "Student", handRaised: Boolean(r.hand_raised_at) })));
  }, [session.id, people]);

  /* A reaction arriving means the totals changed: count the saved ones, at
     most every 1.5 seconds, and once more after the last of a burst. */
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseStale = useRef(false);
  const onReaction = useCallback(() => {
    pulseStale.current = true;
    if (pulseTimer.current) return;
    const count = async (kind: ReactionKind) => {
      const { count } = await browserClient()
        .from("reactions")
        .select("id", { count: "exact", head: true })
        .eq("session_id", session.id)
        .eq("kind", kind);
      return count;
    };
    const tick = async () => {
      pulseStale.current = false;
      const [gotIt, slowDown] = await Promise.all([count("check"), count("clock")]);
      setPulse((p) => ({ gotIt: gotIt ?? p.gotIt, slowDown: slowDown ?? p.slowDown }));
      pulseTimer.current = pulseStale.current ? setTimeout(tick, 1500) : null;
    };
    pulseTimer.current = setTimeout(tick, 1500);
  }, [session.id]);
  useEffect(
    () => () => {
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      pulseTimer.current = null;
    },
    [],
  );

  const feed = useClassFeed({
    sessionId: session.id,
    viewerId: instructor.id,
    instructorIds: [instructor.id],
    timeZone: session.timeZone,
    initialChat,
    onReaction,
    onHands: reloadPeople,
  });

  // The broadcast arriving at Mux moves the class to live (webhook).
  useEffect(() => {
    const supabase = browserClient();
    const channel = supabase
      .channel(`session-${session.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${session.id}` },
        ({ new: row }) => {
          if ((row as { status: string }).status === "live") setStatus("live");
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session.id]);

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

  const handsRaised = people.filter((p) => p.handRaised).length;
  const live = status === "live";

  function endClass() {
    startEnding(async () => {
      const result = await endClassAction(session.id);
      if (!result.ok) return setEndError(result.error ?? "The class didn't end. Try again.");
      confirmRef.current?.close();
      setEnded({ seconds: live ? Math.round((Date.now() - startedAt.current) / 1000) : 0 });
      router.refresh();
    });
  }

  if (ended) {
    const questions = feed.messages.filter((m) => m.question);
    return (
      <div className="flex min-h-dvh flex-col bg-white text-ink">
        <header className="border-b border-line px-4 py-4 lg:px-12 lg:py-6">
          <Logo className="w-[140px] lg:w-[166px]" />
        </header>
        <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-6 py-12">
          <p className="font-medium text-teal-deep">
            {session.week ? `Week ${session.week} · ` : ""}
            {session.title}
          </p>
          <h1 className="mt-4 text-4xl md:text-5xl">Class ended</h1>
          <dl className="mt-10 grid grid-cols-3 gap-6 border-y border-line py-7">
            <Stat label="Taught for" value={formatClock(ended.seconds)} />
            <Stat label="Questions" value={`${questions.filter((q) => q.answered).length} of ${questions.length} answered`} />
            <Stat label="Students" value={String(people.length)} />
          </dl>
          <p className="mt-7 leading-relaxed text-muted">
            Mux is finishing the recording. Students now see the feedback form, and their replies will be with you
            before next class.
          </p>
          <ButtonLink href="/staff/classes" arrow className="mt-9 self-start">
            Back to classes
          </ButtonLink>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white text-ink">
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3 lg:gap-8 lg:px-12 lg:py-5">
        <Logo className="hidden w-[166px] lg:block" />
        <div className="min-w-0 flex-1 lg:border-l lg:border-line lg:pl-8">
          <h1 className="truncate text-base lg:text-2xl">{session.title}</h1>
          <p className="mt-0.5 truncate text-xs text-muted lg:mt-1 lg:text-base">
            {live && (
              <span className="lg:hidden">
                <LiveTimer startSeconds={session.elapsedSeconds} compact />
                <span className="font-medium text-rec-strong"> · Rec</span> ·{" "}
              </span>
            )}
            {session.week ? `Week ${session.week} · ` : ""}You are teaching
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-6">
          {live ? (
            <>
              <span className="hidden lg:inline-flex">
                <LiveTimer startSeconds={session.elapsedSeconds} />
              </span>
              <p className="hidden h-11 items-center gap-2.5 rounded-full bg-danger-soft px-4 font-medium text-rec-deep lg:inline-flex">
                <span className="size-2 rounded-full bg-rec-strong" aria-hidden="true" />
                Recording
              </p>
            </>
          ) : (
            <p className="hidden text-muted lg:block">Starts {session.startsAtLabel}</p>
          )}
          <p className="hidden text-muted xl:block">{people.length} students</p>
          <Button
            variant="danger"
            onClick={() => confirmRef.current?.showModal()}
            className="h-9 px-4 text-sm lg:h-11 lg:px-7 lg:text-[0.95rem]"
          >
            End class
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col short:flex-row lg:flex-row">
        <main className="flex shrink-0 flex-col justify-center bg-surface p-3 sm:p-5 md:p-8 short:min-w-0 short:flex-1 short:shrink short:p-3 lg:min-h-0 lg:flex-1 lg:shrink lg:justify-start lg:p-12">
          <section
            aria-label={live ? "Your class, as students see it" : "Broadcast setup"}
            className="relative mx-auto flex aspect-video w-full flex-col overflow-hidden rounded-xl border border-line bg-white text-ink shadow-sm [container-type:inline-size] short:max-w-[calc((100dvh-8.5rem)*16/9)] lg:aspect-auto lg:max-w-none lg:min-h-0 lg:flex-1 lg:rounded-2xl"
          >
            {live && playback ? (
              <>
                <ClassVideo playback={playback} live title={session.title} viewerId={instructor.id} />
                <p className="absolute top-[2cqw] left-[2cqw] rounded-md bg-ink/85 px-[1.5cqw] py-[0.6cqw] text-[2.2cqw] text-white lg:top-6 lg:left-7 lg:px-3.5 lg:py-1.5 lg:text-[0.95rem]">
                  Preview · a few seconds behind
                </p>
              </>
            ) : (
              <BroadcastSetup sessionId={session.id} live={live} />
            )}
          </section>

          {/* The class's pulse */}
          <div className="mx-auto mt-3 flex w-full flex-wrap items-center gap-x-6 gap-y-3 sm:mt-5 short:mt-3 short:max-w-[calc((100dvh-8.5rem)*16/9)] lg:mt-8 lg:max-w-none">
            {live && playback && <StreamSettingsButton sessionId={session.id} />}
            <ul aria-label="Class reactions" className="ml-auto flex gap-5 text-sm text-muted sm:gap-7 sm:text-base lg:text-lg">
              <PulseStat value={pulse.gotIt} label="got it" />
              <PulseStat value={pulse.slowDown} label="slow down" />
              <PulseStat value={handsRaised} label={handsRaised === 1 ? "hand raised" : "hands raised"} highlight={handsRaised > 0} />
            </ul>
          </div>
        </main>

        <SidePanel
          messages={feed.messages}
          send={feed.send}
          markAnswered={feed.markAnswered}
          people={people}
          lowerHand={(id) => {
            setPeople((list) => list.map((p) => (p.id === id ? { ...p, handRaised: false } : p)));
            void feed.setHand(id, false);
          }}
        />
      </div>

      <dialog
        ref={confirmRef}
        aria-labelledby="end-class-title"
        className="m-auto w-[min(100%-2rem,460px)] rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9"
      >
        <h2 id="end-class-title" className="text-2xl">
          End the class for everyone?
        </h2>
        <p className="mt-3 leading-relaxed text-muted">
          The stream stops for all {people.length} students and the recording is finished. You can&apos;t restart it.
          Stop streaming in OBS too.
        </p>
        {endError && (
          <p role="alert" className="mt-4 text-danger">
            {endError}
          </p>
        )}
        <form method="dialog" className="mt-8 flex flex-wrap justify-end gap-3">
          <Button type="submit" variant="outline">
            Keep teaching
          </Button>
          <Button type="button" variant="danger" onClick={endClass} disabled={ending}>
            {ending ? "Ending…" : "End class"}
          </Button>
        </form>
      </dialog>
    </div>
  );
}

/* ---------------------------------------------------------------- Broadcast */

/* Before the class is live: the OBS settings, and the wait for the stream. */
function BroadcastSetup({ sessionId, live }: { sessionId: string; live: boolean }) {
  return (
    <div className="flex flex-1 flex-col justify-center overflow-y-auto px-[5cqw] py-[3cqw] lg:px-12 lg:py-10">
      <p className="font-medium text-teal-deep">{live ? "You're live" : "Not live yet"}</p>
      <h2 className="mt-2 text-3xl lg:text-4xl">{live ? "Loading the preview…" : "Go live from OBS"}</h2>
      {!live && (
        <ol className="mt-4 max-w-xl list-decimal space-y-1.5 pl-5 leading-relaxed text-muted">
          <li>In OBS, open Settings, then Stream. Choose Custom as the service.</li>
          <li>Paste the server and stream key below, then Start Streaming.</li>
          <li>This page switches to the preview within a few seconds, and recording starts.</li>
        </ol>
      )}
      <div className="mt-6">
        <StreamSettings sessionId={sessionId} />
      </div>
    </div>
  );
}

function StreamSettings({ sessionId }: { sessionId: string }) {
  const [details, setDetails] = useState<Broadcast | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState("");
  const [loading, startLoading] = useTransition();

  function load() {
    startLoading(async () => setDetails(await prepareBroadcast(sessionId)));
  }

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  if (!details) {
    return (
      <Button type="button" onClick={load} disabled={loading}>
        {loading ? "Getting your stream…" : "Show stream settings"}
      </Button>
    );
  }
  if (!details.ok) {
    return (
      <p role="alert" className="text-danger">
        {details.error}
      </p>
    );
  }

  const row = "flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3";
  return (
    <dl className="max-w-xl space-y-3">
      <div className={row}>
        <dt className="w-24 shrink-0 text-sm text-muted">Server</dt>
        <dd className="min-w-0 flex-1 truncate font-mono text-sm">{details.rtmpUrl}</dd>
        <button type="button" onClick={() => copy("server", details.rtmpUrl)} className="text-sm font-medium text-teal-deep hover:text-teal">
          {copied === "server" ? "Copied" : "Copy"}
        </button>
      </div>
      <div className={row}>
        <dt className="w-24 shrink-0 text-sm text-muted">Stream key</dt>
        <dd className="min-w-0 flex-1 truncate font-mono text-sm">{revealed ? details.streamKey : "•".repeat(24)}</dd>
        <button type="button" onClick={() => setRevealed((v) => !v)} className="text-sm font-medium text-teal-deep hover:text-teal">
          {revealed ? "Hide" : "Show"}
        </button>
        <button type="button" onClick={() => copy("key", details.streamKey)} className="text-sm font-medium text-teal-deep hover:text-teal">
          {copied === "key" ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-sm text-muted">Keep the stream key private: anyone with it can broadcast to this class.</p>
    </dl>
  );
}

/* While live: the settings again, in a dialog, in case OBS needs them. */
function StreamSettingsButton({ sessionId }: { sessionId: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        Stream settings
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="stream-settings-title"
        onClose={() => setOpen(false)}
        className="m-auto w-[min(100%-2rem,620px)] rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9"
      >
        <h2 id="stream-settings-title" className="text-2xl">
          Stream settings
        </h2>
        <div className="mt-6">{open && <StreamSettings sessionId={sessionId} />}</div>
        <form method="dialog" className="mt-8 flex justify-end">
          <Button type="submit" variant="outline">
            Close
          </Button>
        </form>
      </dialog>
    </>
  );
}

/* ---------------------------------------------------------------- Stage pieces */

function PulseStat({ value, label, highlight = false }: { value: number; label: string; highlight?: boolean }) {
  return (
    <li className={"tabular-nums " + (highlight ? "font-medium text-teal-deep" : "")}>
      <span className={"font-medium " + (highlight ? "" : "text-ink")}>{value}</span> {label}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1.5 font-display text-lg tabular-nums">{value}</dd>
    </div>
  );
}

/* ---------------------------------------------------------------- Panel */

type Tab = "questions" | "chat" | "people";

type Send = (body: string, question: boolean) => Promise<boolean>;

type PanelProps = {
  messages: ChatMessage[];
  send: Send;
  markAnswered: (id: string) => void;
  people: Person[];
  lowerHand: (id: string) => void;
};

function SidePanel({ messages, send, markAnswered, people, lowerHand }: PanelProps) {
  const [tab, setTab] = useState<Tab>("questions");
  const open = messages.filter((m) => m.question && !m.answered);
  const answered = messages.filter((m) => m.question && m.answered);

  return (
    <aside
      aria-label="Questions, chat and people"
      className="flex min-h-0 w-full flex-1 flex-col border-line bg-white text-ink short:w-[min(320px,40vw)] short:border-l lg:border-l short:flex-none lg:w-[400px] lg:flex-none lg:shrink-0 xl:w-[480px]"
    >
      <div role="tablist" aria-label="Panel views" className="flex shrink-0 gap-8 border-b border-line px-5 pt-3 md:px-7 md:pt-6">
        <TabButton active={tab === "questions"} onClick={() => setTab("questions")}>
          Questions<span className="tabular-nums">&nbsp;·&nbsp;{open.length}</span>
        </TabButton>
        <TabButton active={tab === "chat"} onClick={() => setTab("chat")}>
          Chat
        </TabButton>
        <TabButton active={tab === "people"} onClick={() => setTab("people")}>
          People
        </TabButton>
      </div>

      {tab === "questions" && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 md:px-6 md:py-7">
          {open.length === 0 && <p className="px-1 text-muted">No questions waiting. New ones appear here.</p>}
          <ul className="space-y-4">
            {open.map((q) => (
              <li key={q.id} className="rounded-xl border border-line px-5 py-5">
                <p className="leading-relaxed">{q.body}</p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-sm text-muted">
                    {q.author} · {q.time}
                  </p>
                  <button
                    type="button"
                    onClick={() => markAnswered(q.id)}
                    className="inline-flex h-10 shrink-0 items-center rounded-full border border-line-strong px-5 text-[0.95rem] transition-colors hover:bg-surface"
                  >
                    Mark answered
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {answered.length > 0 && (
            <ul className="mt-8 space-y-6 px-1" aria-label="Answered">
              {answered.map((q) => (
                <li key={q.id}>
                  <p className="leading-relaxed text-muted">{q.body}</p>
                  <p className="mt-1.5 text-sm text-teal-deep">Answered</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "chat" && <ChatView messages={messages} send={send} />}

      {tab === "people" && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-7 md:py-7">
          <p className="text-sm text-muted">
            {people.length} {people.length === 1 ? "student" : "students"} in class
          </p>
          <ul className="mt-4 divide-y divide-line">
            {[...people]
              .sort((a, b) => Number(Boolean(b.handRaised)) - Number(Boolean(a.handRaised)))
              .map((p) => (
                <li key={p.id} className="flex items-center gap-3.5 py-3">
                  <Avatar name={p.name} tone={p.handRaised ? "teal" : "ink"} />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {p.handRaised && (
                    <button
                      type="button"
                      onClick={() => lowerHand(p.id)}
                      aria-label={`Lower ${p.name}'s hand`}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-mint-soft px-3.5 text-sm text-teal-deep transition-colors hover:bg-teal-soft"
                    >
                      {Icons.hand}
                      Lower hand
                    </button>
                  )}
                </li>
              ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

function ChatView({ messages, send: save }: { messages: ChatMessage[]; send: Send }) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    if (await save(body, false)) setDraft("");
    setSending(false);
  }

  return (
    <>
      <div ref={logRef} role="log" aria-live="polite" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 md:space-y-7 md:px-7 md:py-8">
        {messages.map((m) => (
          <ChatLine key={m.id} message={m} />
        ))}
      </div>
      <form
        onSubmit={send}
        className="flex shrink-0 gap-2.5 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:gap-3 md:px-7 md:py-6"
      >
        <label htmlFor="teach-chat-input" className="sr-only">
          Message the class
        </label>
        <input
          id="teach-chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message the class"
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
      </form>
    </>
  );
}

function ChatLine({ message: m }: { message: ChatMessage }) {
  if (m.role === "you") {
    return (
      <div className="rounded-xl bg-teal-soft px-6 py-5">
        <p className="text-sm font-medium text-teal-deep">
          {m.author} (you) · Instructor · {m.time}
        </p>
        <p className="mt-1.5 leading-relaxed">{m.body}</p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-sm text-muted">
        {m.author} · {m.time}
      </p>
      <p className="mt-1.5 leading-relaxed">{m.body}</p>
      {m.question && <QuestionNote answered={Boolean(m.answered)} />}
    </div>
  );
}

function QuestionNote({ answered }: { answered: boolean }) {
  return (
    <p className="mt-2.5 flex items-center gap-2 text-sm text-teal-deep">
      {Icons.question}
      {answered ? "Question · answered" : "Question · waiting"}
    </p>
  );
}
