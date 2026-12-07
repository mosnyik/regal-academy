"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icons } from "@/components/Icons";
import { Avatar, Button, ButtonLink, Logo } from "@/components/ui";
import type { ChatMessage, liveClass as LiveClassData, teaching as TeachingData } from "@/lib/mock";
import { LiveTimer, SlideContent, TabButton, formatClock } from "../../shared";

type Props = {
  liveClass: typeof LiveClassData;
  teaching: typeof TeachingData;
  instructor: string;
};

type Person = (typeof TeachingData)["people"][number];

/* The instructor's side of the live class (design/08-instructor-live-room.png):
   what they share, their camera and mic, the recording, the class's pulse,
   and the questions, chat and people in the panel.

   Video, recording and the class's reactions are mocked until LiveKit is
   wired up. Below lg it stacks like the student room: header, stage,
   controls, then the panel taking the rest of the height. */
export function TeachingRoom({ liveClass, teaching, instructor }: Props) {
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [sharing, setSharing] = useState(true);
  const [recording, setRecording] = useState(true);
  const [messages, setMessages] = useState(teaching.chat);
  const [people, setPeople] = useState(teaching.people);
  const [pulse, setPulse] = useState(teaching.pulse);
  const [ended, setEnded] = useState<{ seconds: number } | null>(null);
  const startedAt = useRef(0);
  const confirmRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    startedAt.current = Date.now() - liveClass.elapsedSeconds * 1000;
  }, [liveClass.elapsedSeconds]);

  // Mock: the class keeps reacting.
  useEffect(() => {
    const timer = setInterval(() => {
      setPulse((p) => (Math.random() < 0.8 ? { ...p, gotIt: p.gotIt + 1 } : { ...p, slowDown: p.slowDown + 1 }));
    }, 9000);
    return () => clearInterval(timer);
  }, []);

  const handsRaised = people.filter((p) => p.handRaised).length;

  function endClass() {
    confirmRef.current?.close();
    setRecording(false);
    setEnded({ seconds: Math.round((Date.now() - startedAt.current) / 1000) });
  }

  if (ended) {
    const questions = messages.filter((m) => m.question);
    return (
      <div className="flex min-h-dvh flex-col bg-white text-ink">
        <header className="border-b border-line px-4 py-4 lg:px-12 lg:py-6">
          <Logo className="w-[140px] lg:w-[166px]" />
        </header>
        <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-6 py-12">
          <p className="font-medium text-teal-deep">
            Week {liveClass.week} · {liveClass.title}
          </p>
          <h1 className="mt-4 text-4xl leading-tight font-semibold tracking-[-0.035em] md:text-5xl">Class ended</h1>
          <dl className="mt-10 grid grid-cols-3 gap-6 border-y border-line py-7">
            <Stat label="Taught for" value={formatClock(ended.seconds)} />
            <Stat label="Questions" value={`${questions.filter((q) => q.answered).length} of ${questions.length} answered`} />
            <Stat label="Students" value={String(liveClass.attendees)} />
          </dl>
          <p className="mt-7 leading-relaxed text-muted">
            The recording is saved. Students now see the feedback form, and their replies will be with you before next
            class.
          </p>
          <ButtonLink href="/staff/classes" arrow className="mt-9 self-start">
            Back to classes
          </ButtonLink>
        </main>
      </div>
    );
  }

  const control =
    "inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors sm:size-14 lg:size-16";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white text-ink">
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3 lg:gap-8 lg:px-12 lg:py-5">
        <Logo className="hidden w-[166px] lg:block" />
        <div className="min-w-0 flex-1 lg:border-l lg:border-line lg:pl-8">
          <h1 className="truncate text-base lg:text-2xl">{liveClass.title}</h1>
          <p className="mt-0.5 truncate text-xs text-muted lg:mt-1 lg:text-base">
            <span className="lg:hidden">
              <LiveTimer startSeconds={liveClass.elapsedSeconds} compact />
              {recording && <span className="font-medium text-rec-strong"> · Rec</span>} ·{" "}
            </span>
            Week {liveClass.week} · You are teaching
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-6">
          <span className="hidden lg:inline-flex">
            <LiveTimer startSeconds={liveClass.elapsedSeconds} />
          </span>
          {recording && (
            <p className="hidden h-11 items-center gap-2.5 rounded-full bg-danger-soft px-4 font-medium text-rec-deep lg:inline-flex">
              <span className="size-2 rounded-full bg-rec-strong" aria-hidden="true" />
              Recording
            </p>
          )}
          <p className="hidden text-muted xl:block">{liveClass.attendees} students</p>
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
            aria-label={sharing ? "Your shared screen" : "Your camera"}
            className={
              "relative mx-auto flex aspect-video w-full flex-col overflow-hidden rounded-xl [container-type:inline-size] short:max-w-[calc((100dvh-8.5rem)*16/9)] lg:aspect-auto lg:max-w-none lg:min-h-0 lg:flex-1 lg:rounded-2xl " +
              (sharing ? "border border-line bg-white text-ink shadow-sm" : "bg-ink-2")
            }
          >
            {sharing ? (
              <>
                <p className="absolute top-[2cqw] left-[2cqw] rounded-md bg-ink/85 px-[1.5cqw] py-[0.6cqw] text-[2.2cqw] text-white lg:top-6 lg:left-7 lg:px-3.5 lg:py-1.5 lg:text-[0.95rem]">
                  Sharing your screen
                </p>
                <div className="pt-[3cqw] lg:pt-4">
                  <SlideContent slide={liveClass.slide} />
                </div>
                <CameraTile
                  on={cameraOn}
                  micOn={micOn}
                  className="absolute right-[3cqw] bottom-[3cqw] aspect-[4/3] w-[24cqw] rounded-[1.2cqw] lg:right-8 lg:bottom-8 lg:w-[min(30%,380px)] lg:rounded-lg"
                />
              </>
            ) : (
              <CameraTile on={cameraOn} micOn={micOn} large className="absolute inset-0" />
            )}

            {/* Hard to miss: the class can't hear you. */}
            {!micOn && (
              <p
                role="status"
                className="absolute top-[2cqw] right-[2cqw] inline-flex items-center gap-[1cqw] rounded-full bg-rec-strong px-[1.8cqw] py-[0.6cqw] text-[2.2cqw] font-medium text-white lg:top-6 lg:right-7 lg:gap-2 lg:px-4 lg:py-1.5 lg:text-[0.95rem] [&_svg]:size-[2.6cqw] lg:[&_svg]:size-4"
              >
                {Icons.micOff}
                You&apos;re muted
              </p>
            )}
          </section>

          {/* Controls, and the class's pulse on the right */}
          <div className="mx-auto mt-3 flex w-full flex-wrap items-center gap-x-6 gap-y-3 sm:mt-5 short:mt-3 short:max-w-[calc((100dvh-8.5rem)*16/9)] lg:mt-8 lg:max-w-none">
            <div className="flex gap-2 sm:gap-3 md:gap-4" role="group" aria-label="Your controls">
              <button
                type="button"
                aria-pressed={!micOn}
                aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
                title={micOn ? "Mute" : "Unmute"}
                onClick={() => setMicOn((v) => !v)}
                className={control + (micOn ? " border-line-strong bg-white hover:bg-teal-soft" : " border-rec-strong bg-rec-strong text-white hover:bg-rec-deep")}
              >
                {micOn ? Icons.mic : Icons.micOff}
              </button>
              <button
                type="button"
                aria-pressed={!cameraOn}
                aria-label={cameraOn ? "Turn camera off" : "Turn camera on"}
                title={cameraOn ? "Camera off" : "Camera on"}
                onClick={() => setCameraOn((v) => !v)}
                className={control + (cameraOn ? " border-line-strong bg-white hover:bg-teal-soft" : " border-rec-strong bg-rec-strong text-white hover:bg-rec-deep")}
              >
                {cameraOn ? Icons.video : Icons.videoOff}
              </button>
              <button
                type="button"
                aria-pressed={sharing}
                aria-label={sharing ? "Stop sharing your screen" : "Share your screen"}
                title={sharing ? "Stop sharing" : "Share screen"}
                onClick={() => setSharing((v) => !v)}
                className={control + (sharing ? " border-teal bg-teal-soft text-teal-deep hover:bg-mint-soft" : " border-line-strong bg-white hover:bg-teal-soft")}
              >
                {Icons.screen}
              </button>
              <button
                type="button"
                aria-pressed={recording}
                onClick={() => setRecording((v) => !v)}
                className={
                  "inline-flex h-11 shrink-0 items-center gap-2.5 rounded-full border px-4 font-medium transition-colors sm:h-14 sm:px-6 lg:h-16 lg:px-9 lg:text-lg " +
                  (recording
                    ? "border-rec-strong bg-rec-strong text-white hover:border-rec-deep hover:bg-rec-deep"
                    : "border-line-strong bg-white hover:bg-teal-soft")
                }
              >
                <span
                  className={"size-2.5 " + (recording ? "rounded-[2px] bg-white" : "rounded-full bg-rec")}
                  aria-hidden="true"
                />
                <span className="sm:hidden">{recording ? "Stop" : "Record"}</span>
                <span className="hidden sm:inline">{recording ? "Stop recording" : "Start recording"}</span>
              </button>
            </div>

            <ul aria-label="Class reactions" className="ml-auto flex gap-5 text-sm text-muted sm:gap-7 sm:text-base lg:text-lg">
              <PulseStat value={pulse.gotIt} label="got it" />
              <PulseStat value={pulse.slowDown} label="slow down" />
              <PulseStat value={handsRaised} label={handsRaised === 1 ? "hand raised" : "hands raised"} highlight={handsRaised > 0} />
            </ul>
          </div>
        </main>

        <SidePanel
          messages={messages}
          setMessages={setMessages}
          people={people}
          setPeople={setPeople}
          attendees={liveClass.attendees}
          instructor={instructor}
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
          All {liveClass.attendees} students leave the room and the recording stops. You can&apos;t restart it.
        </p>
        <form method="dialog" className="mt-8 flex flex-wrap justify-end gap-3">
          <Button type="submit" variant="outline">
            Keep teaching
          </Button>
          <Button type="button" variant="danger" onClick={endClass}>
            End class
          </Button>
        </form>
      </dialog>
    </div>
  );
}

/* ---------------------------------------------------------------- Stage pieces */

function CameraTile({
  on,
  micOn,
  large = false,
  className,
}: {
  on: boolean;
  micOn: boolean;
  large?: boolean;
  className: string;
}) {
  return (
    <div className={`bg-ink-2 text-white ${className}`}>
      {/* Placeholder until video is wired up. */}
      {!on && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className={
              "inline-flex items-center justify-center rounded-full bg-white/10 text-on-dark " +
              (large
                ? "size-[12cqw] lg:size-24 [&_svg]:size-[5cqw] lg:[&_svg]:size-10"
                : "size-[7cqw] lg:size-14 [&_svg]:size-[3.4cqw] lg:[&_svg]:size-6")
            }
          >
            {Icons.videoOff}
            <span className="sr-only">Camera off</span>
          </span>
        </div>
      )}
      <span
        className={
          "absolute inline-flex items-center rounded bg-ink/80 text-white " +
          (large
            ? "bottom-[2cqw] left-[2cqw] gap-[1cqw] px-[1.5cqw] py-[0.5cqw] text-[2.2cqw] lg:bottom-6 lg:left-7 lg:gap-2 lg:px-3 lg:py-1.5 lg:text-[0.95rem] [&_svg]:size-[2.4cqw] lg:[&_svg]:size-4"
            : "bottom-[1.5cqw] left-[1.5cqw] gap-[0.8cqw] px-[1.2cqw] py-[0.5cqw] text-[2.4cqw] lg:bottom-3 lg:left-3 lg:gap-1.5 lg:px-2.5 lg:py-1 lg:text-sm [&_svg]:size-[2.4cqw] lg:[&_svg]:size-4")
        }
      >
        {micOn ? (
          <>
            {Icons.mic}
            <span className="sr-only">Microphone on</span>
            <AudioLevel />
          </>
        ) : (
          <span className="inline-flex text-rec">
            {Icons.micOff}
            <span className="sr-only">Microphone off</span>
          </span>
        )}
        You
      </span>
    </div>
  );
}

/* Three bars showing the microphone picking up sound. Mocked as a steady
   animation; with LiveKit it follows the track's real audio level. */
function AudioLevel() {
  return (
    <span aria-hidden="true" className="inline-flex h-[2.2cqw] items-end gap-[0.3cqw] lg:h-3.5 lg:gap-[3px]">
      {["0s", "-0.3s", "-0.6s"].map((delay) => (
        <span
          key={delay}
          style={{ animationDelay: delay }}
          className="h-full w-[0.45cqw] origin-bottom animate-level rounded-full bg-mint lg:w-[3px]"
        />
      ))}
    </span>
  );
}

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
      <dd className="mt-1.5 font-display text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/* ---------------------------------------------------------------- Panel */

type Tab = "questions" | "chat" | "people";

type PanelProps = {
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  people: Person[];
  setPeople: React.Dispatch<React.SetStateAction<Person[]>>;
  attendees: number;
  instructor: string;
};

function SidePanel({ messages, setMessages, people, setPeople, attendees, instructor }: PanelProps) {
  const [tab, setTab] = useState<Tab>("questions");
  const open = messages.filter((m) => m.question && !m.answered);
  const answered = messages.filter((m) => m.question && m.answered);

  function markAnswered(id: string) {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, answered: true } : m)));
  }

  function lowerHand(id: string) {
    setPeople((list) => list.map((p) => (p.id === id ? { ...p, handRaised: false } : p)));
  }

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

      {tab === "chat" && <ChatView messages={messages} setMessages={setMessages} instructor={instructor} />}

      {tab === "people" && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-7 md:py-7">
          <p className="text-sm text-muted">{attendees} students in class</p>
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
          {attendees > people.length && (
            <p className="mt-3 text-sm text-muted">and {attendees - people.length} more</p>
          )}
        </div>
      )}
    </aside>
  );
}

function ChatView({
  messages,
  setMessages,
  instructor,
}: {
  messages: ChatMessage[];
  setMessages: PanelProps["setMessages"];
  instructor: string;
}) {
  const [draft, setDraft] = useState("");
  const logRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages.length]);

  function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    setMessages((list) => [
      ...list,
      { id: `local-${now.getTime()}`, author: instructor, time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, body, role: "you" },
    ]);
    setDraft("");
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
          disabled={!draft.trim()}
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
