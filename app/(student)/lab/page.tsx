import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Icons } from "@/components/Icons";
import { Avatar, Card, FeaturePanel, Eyebrow, SectionHeader, buttonClass } from "@/components/ui";
import { formatSessionDate } from "@/lib/calendar";
import { labConfig } from "@/lib/lab-handoff";
import { lab, timetable, type Exercise } from "@/lib/mock";

export const metadata: Metadata = { title: "Lab" };

/* "25 Feb" for a YYYY-MM-DD date. */
function dayMonth(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

/* An exercise opens on the day of its class. */
const opensOn = (week: number) => timetable.sessions.find((s) => s.week === week)?.date;

export default function LabPage() {
  const connected = labConfig() !== null;
  const { current, feedback, exercises } = lab;
  const done = exercises.filter((e) => e.status === "reviewed" || e.status === "submitted").length;
  const lastShown = exercises.at(-1)?.week ?? 0;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <Eyebrow className="mb-3">{timetable.cohort}</Eyebrow>
          <h1 className="text-4xl leading-tight font-semibold tracking-[-0.035em] md:text-5xl">Lab</h1>
          <p className="mt-4 text-muted">{lab.intro}</p>
        </div>
        <LabButton connected={connected} variant="outline">
          Open Regal Lab {Icons.external}
        </LabButton>
      </header>

      {!connected && (
        <p role="status" className="mt-8 rounded-xl bg-surface px-6 py-4 text-muted">
          Regal Lab isn&apos;t connected to the platform yet, so the lab buttons are turned off for now.
        </p>
      )}

      <div className="mt-10 grid grid-cols-1 gap-5 sm:mt-12 sm:gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* This week's exercise */}
        <FeaturePanel className="px-6 py-8 sm:px-8 sm:py-10 md:px-14 md:py-12">
          <p className="font-medium text-teal-deep">
            This week · {current.module}
          </p>
          <h2 className="mt-4 text-3xl leading-tight md:text-[2.25rem]">{current.title}</h2>
          <p className="mt-6 max-w-[60ch] leading-relaxed text-muted">{current.brief}</p>

          <div className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-1 text-muted">
            <p>
              Step {current.step} of {current.steps}: {current.stepName}
            </p>
            <p>Due {formatSessionDate(current.due)}</p>
          </div>
          <div
            role="progressbar"
            aria-label="Exercise progress"
            aria-valuemin={0}
            aria-valuemax={current.steps}
            aria-valuenow={current.step - 1}
            aria-valuetext={`On step ${current.step} of ${current.steps}`}
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
          >
            <div
              className="h-full rounded-full bg-teal"
              style={{ width: `${((current.step - 1) / (current.steps - 1)) * 100}%` }}
            />
          </div>

          <LabButton connected={connected} variant="primary" exercise={current.week} className="mt-8">
            Continue in the lab {Icons.arrowRight}
          </LabButton>
        </FeaturePanel>

        {/* Latest feedback from the coach */}
        <Card className="px-6 py-8 sm:px-8 sm:py-10">
          <p className="text-muted">Feedback on week {feedback.week}</p>
          <div className="mt-4 flex items-center gap-3">
            <Avatar name={feedback.coach} tone="teal" />
            <div className="leading-tight">
              <p className="font-medium">{feedback.coach}</p>
              <p className="mt-1 text-sm text-muted">{feedback.when}</p>
            </div>
          </div>
          <blockquote className="mt-6 font-display text-xl leading-relaxed font-medium tracking-[-0.01em]">
            &ldquo;{feedback.quote}&rdquo;
          </blockquote>
          <details className="group mt-6">
            <summary className="cursor-pointer list-none font-medium text-teal-deep hover:text-teal [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">See full feedback</span>
              <span className="hidden group-open:inline">Hide full feedback</span>
            </summary>
            <ul className="mt-4 space-y-3 border-l-2 border-teal-soft pl-5 leading-relaxed text-muted">
              {feedback.more.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </details>
        </Card>
      </div>

      {/* All exercises */}
      <section className="mt-16">
        <SectionHeader
          title="Exercises"
          action={
            <p className="text-sm text-muted">
              {done} of {lab.totalExercises} done
            </p>
          }
        />
        <ul>
          {exercises.map((e) => (
            <li
              key={e.week}
              aria-current={e.status === "in-progress" ? "step" : undefined}
              className={
                "flex items-center gap-5 border-b border-line py-5 sm:gap-10 sm:py-6 " +
                (e.status === "in-progress" ? "-mx-4 rounded-xl border-transparent bg-surface px-4 sm:-mx-6 sm:px-6" : "")
              }
            >
              <p className="w-8 shrink-0 font-display text-2xl font-medium tracking-[-0.02em] text-muted sm:w-12">
                <span className="sr-only">Week </span>
                {String(e.week).padStart(2, "0")}
              </p>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg leading-snug">{e.title}</h3>
                <p className="mt-1 text-muted">{e.topic}</p>
                <div className="mt-2 text-sm sm:hidden">
                  <ExerciseState exercise={e} />
                </div>
              </div>
              <div className="hidden sm:block">
                <ExerciseState exercise={e} />
              </div>
            </li>
          ))}
        </ul>
        {lastShown < lab.totalExercises && (
          <p className="mt-8 text-muted">
            Weeks {lastShown + 1} to {lab.totalExercises} open as the course goes on.
          </p>
        )}
      </section>
    </>
  );
}

function ExerciseState({ exercise: e }: { exercise: Exercise }) {
  switch (e.status) {
    case "reviewed":
      return <p className="flex shrink-0 items-center gap-2 text-teal-deep">{Icons.check} Reviewed</p>;
    case "submitted":
      return <p className="shrink-0 text-ink">Submitted</p>;
    case "in-progress":
      return (
        <p className="shrink-0 font-medium">
          Step {e.step} of {lab.current.steps}
        </p>
      );
    case "locked": {
      const date = opensOn(e.week);
      return <p className="shrink-0 text-muted">{date ? `Opens ${dayMonth(date)}` : "Not open yet"}</p>;
    }
  }
}

/* Posts to the handoff route, which signs the student into Regal Lab in a new
   tab. Disabled until the lab's address and signing key are configured. */
function LabButton({
  connected,
  variant,
  exercise,
  className,
  children,
}: {
  connected: boolean;
  variant: "primary" | "outline";
  exercise?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form action="/api/lab/open" method="post" target="_blank" className={className}>
      {exercise !== undefined && <input type="hidden" name="exercise" value={exercise} />}
      <button type="submit" disabled={!connected} className={buttonClass(variant, "lg")}>
        {children}
      </button>
    </form>
  );
}
