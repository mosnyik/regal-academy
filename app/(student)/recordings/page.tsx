import type { Metadata } from "next";
import { Icons } from "@/components/Icons";
import { Card, FeaturePanel, PageHeader, SectionHeader } from "@/components/ui";
import { formatSessionDate } from "@/lib/calendar";
import { timetable, type SessionStatus } from "@/lib/mock";

export const metadata: Metadata = { title: "Recordings" };

/* What each class's recording is doing while recordings are still locked. */
const recordingState: Record<SessionStatus, { label: string; tone: string }> = {
  attended: { label: "Recorded, locked", tone: "text-muted" },
  missed: { label: "Recorded, locked", tone: "text-muted" },
  tonight: { label: "Recording tonight", tone: "text-teal-deep" },
  upcoming: { label: "Not yet held", tone: "text-muted" },
};

/* "18 April" for a YYYY-MM-DD date. */
function dayMonth(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

export default function RecordingsPage() {
  const sessions = timetable.sessions;
  const recorded = sessions.filter((s) => s.status === "attended" || s.status === "missed").length;
  const opensOn = dayMonth(timetable.recordingsOpenOn);

  return (
    <>
      <PageHeader eyebrow={timetable.cohort} title="Recordings" />

      <FeaturePanel className="mt-12 flex flex-col gap-6 px-8 py-10 sm:flex-row sm:items-center sm:gap-10 md:px-16 md:py-16">
        <span
          aria-hidden="true"
          className="inline-flex size-20 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white text-teal-deep"
        >
          {Icons.lock}
        </span>
        <div>
          <h2 className="text-3xl leading-tight md:text-[2.5rem]">Recordings open on {opensOn}.</h2>
          <p className="mt-4 text-muted">
            Every class is being recorded. You&apos;ll get all {sessions.length === 12 ? "twelve" : sessions.length} here
            after graduation.
          </p>
        </div>
      </FeaturePanel>

      <section className="mt-16">
        <SectionHeader
          title={`All ${sessions.length} sessions`}
          action={<p className="text-sm text-muted">{recorded} recorded so far</p>}
        />
        <ul className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s) => {
            const state = recordingState[s.status];
            return (
              <li key={s.week}>
                <Card className="h-full px-7 py-7">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="font-display text-2xl font-medium tracking-[-0.02em]">
                      <span className="sr-only">Week </span>
                      {String(s.week).padStart(2, "0")}
                    </p>
                    <p className={`text-sm ${state.tone}`}>{state.label}</p>
                  </div>
                  <h3 className="mt-4 text-lg leading-snug">{s.title}</h3>
                  <p className="mt-3 text-muted">{formatSessionDate(s.date)}</p>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
