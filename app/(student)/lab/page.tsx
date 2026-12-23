import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Icons } from "@/components/Icons";
import { Avatar, Card, FeaturePanel, Eyebrow, SectionHeader, buttonClass } from "@/components/ui";
import { formatSessionDate } from "@/lib/calendar";
import { requireStudent } from "@/lib/auth";
import { cohortSessions, format } from "@/lib/data/classes";
import { labExercises, latestLabFeedback, type Exercise } from "@/lib/data/student";
import { labConfig } from "@/lib/lab-handoff";

export const metadata: Metadata = { title: "Lab" };

const INTRO = "One exercise a week, on the same kind of work you will do in a GRC role.";

export default async function LabPage() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const connected = labConfig() !== null;
  const [all, sessions, feedback] = await Promise.all([
    labExercises(me.id, me.cohort.courseId),
    cohortSessions(me.cohort.id),
    latestLabFeedback(me.id),
  ]);
  const total = all.length;
  // Exercises open with their class: list those open so far, and the next one.
  const exercises = all.filter((e, i) => e.status !== "locked" || i === 0 || all[i - 1].status !== "locked");
  const current = all.find((e) => e.status === "in-progress") ?? null;
  const done = all.filter((e) => e.status === "reviewed" || e.status === "submitted").length;
  const lastShown = exercises.at(-1)?.week ?? 0;
  /* An exercise opens on the day of its class: "25 Feb". */
  const opensOn = (week: number) => {
    const s = sessions.find((x) => x.week === week);
    return s ? format(s.startsAt, tz, { day: "numeric", month: "short" }) : null;
  };

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <Eyebrow className="mb-3">{me.cohort.name}</Eyebrow>
          <h1 className="text-4xl md:text-5xl">Lab</h1>
          <p className="mt-4 text-muted">{INTRO}</p>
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
        {current ? (
          <FeaturePanel className="px-6 py-8 sm:px-8 sm:py-10 md:px-14 md:py-12">
            <p className="font-medium text-teal-deep">This week · {current.module}</p>
            <h2 className="mt-4 text-3xl md:text-[2.25rem]">{current.title}</h2>
            <p className="mt-6 max-w-[60ch] leading-relaxed text-muted">{current.brief}</p>

            <div className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-1 text-muted">
              <p>
                Step {current.step} of {current.steps.length}
                {current.steps[current.step - 1] && `: ${current.steps[current.step - 1]}`}
              </p>
              {current.dueOn && <p>Due {formatSessionDate(current.dueOn)}</p>}
            </div>
            <div
              role="progressbar"
              aria-label="Exercise progress"
              aria-valuemin={0}
              aria-valuemax={current.steps.length}
              aria-valuenow={current.step - 1}
              aria-valuetext={`On step ${current.step} of ${current.steps.length}`}
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"
            >
              <div
                className="h-full rounded-full bg-teal"
                style={{ width: `${((current.step - 1) / Math.max(1, current.steps.length - 1)) * 100}%` }}
              />
            </div>

            <LabButton connected={connected} variant="primary" exercise={current.week} className="mt-8">
              Continue in the lab {Icons.arrowRight}
            </LabButton>
          </FeaturePanel>
        ) : (
          <FeaturePanel className="px-6 py-8 sm:px-8 sm:py-10 md:px-14 md:py-12">
            <p className="font-medium text-teal-deep">This week</p>
            <h2 className="mt-4 text-3xl md:text-[2.25rem]">Nothing in progress</h2>
            <p className="mt-6 max-w-[60ch] leading-relaxed text-muted">
              Your next exercise opens on the day of its class.
            </p>
          </FeaturePanel>
        )}

        {/* Latest feedback from the coach */}
        {feedback ? (
        <Card className="px-6 py-8 sm:px-8 sm:py-10">
          <p className="text-muted">Feedback on week {feedback.week}</p>
          <div className="mt-4 flex items-center gap-3">
            <Avatar name={feedback.coach} tone="teal" />
            <div className="leading-tight">
              <p className="font-medium">{feedback.coach}</p>
              <p className="mt-1 text-sm text-muted">{format(feedback.createdAt, tz, { weekday: "long", day: "numeric", month: "short" })}</p>
            </div>
          </div>
          <blockquote className="mt-6 text-lg leading-relaxed">
            &ldquo;{feedback.quote}&rdquo;
          </blockquote>
          <details className="group mt-6">
            <summary className="cursor-pointer list-none font-medium text-teal-deep hover:text-teal [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">See full feedback</span>
              <span className="hidden group-open:inline">Hide full feedback</span>
            </summary>
            <ul className="mt-4 space-y-3 border-l-2 border-teal-soft pl-5 leading-relaxed text-muted">
              {feedback.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </details>
        </Card>
        ) : (
          <Card className="px-6 py-8 sm:px-8 sm:py-10">
            <p className="text-muted">Feedback</p>
            <p className="mt-4 leading-relaxed">Your coach&apos;s feedback on each exercise appears here once it&apos;s reviewed.</p>
          </Card>
        )}
      </div>

      {/* All exercises */}
      <section className="mt-16">
        <SectionHeader
          title="Exercises"
          action={
            <p className="text-sm text-muted">
              {done} of {total} done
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
              <p className="w-8 shrink-0 font-display text-2xl text-muted sm:w-12">
                <span className="sr-only">Week </span>
                {String(e.week).padStart(2, "0")}
              </p>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg">{e.title}</h3>
                <p className="mt-1 text-muted">{e.topic}</p>
                <div className="mt-2 text-sm sm:hidden">
                  <ExerciseState exercise={e} opensOn={opensOn(e.week)} />
                </div>
              </div>
              <div className="hidden sm:block">
                <ExerciseState exercise={e} opensOn={opensOn(e.week)} />
              </div>
            </li>
          ))}
        </ul>
        {lastShown < total && (
          <p className="mt-8 text-muted">
            Weeks {lastShown + 1} to {total} open as the course goes on.
          </p>
        )}
      </section>
    </>
  );
}

function ExerciseState({ exercise: e, opensOn }: { exercise: Exercise; opensOn: string | null }) {
  switch (e.status) {
    case "reviewed":
      return <p className="flex shrink-0 items-center gap-2 text-teal-deep">{Icons.check} Reviewed</p>;
    case "submitted":
      return <p className="shrink-0 text-ink">Submitted</p>;
    case "in-progress":
      return (
        <p className="shrink-0 font-medium">
          Step {e.step} of {e.steps.length}
        </p>
      );
    case "locked":
      return <p className="shrink-0 text-muted">{opensOn ? `Opens ${opensOn}` : "Not open yet"}</p>;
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
