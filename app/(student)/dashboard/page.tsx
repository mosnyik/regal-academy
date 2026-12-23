import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/Icons";
import { ArrowLink, ButtonLink, Card, Chip, FeaturePanel, PageHeader, SectionHeader } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import {
  cohortSessions,
  format,
  isOver,
  joinableSession,
  nextSession,
  sameDay,
  shortDate,
  timeRange,
  until,
} from "@/lib/data/classes";
import { moduleRows } from "@/lib/data/course";
import { courseModules, labExercises, type ModuleStatus } from "@/lib/data/student";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const now = new Date();
  const [sessions, exercises, course] = await Promise.all([
    cohortSessions(me.cohort.id),
    labExercises(me.id, me.cohort.courseId),
    moduleRows(me.cohort.courseId),
  ]);
  const modules = courseModules(course, sessions, now);

  const next = nextSession(sessions, now);
  const canJoin = Boolean(joinableSession(sessions, now));
  const week = next?.week ?? sessions.at(-1)?.week ?? 0;
  const hour = Number(format(now, tz, { hour: "numeric", hourCycle: "h23" }));
  const greeting = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const firstName = me.name.split(/\s+/)[0];
  const upcoming = sessions.filter((s) => !isOver(s, now)).slice(0, 3);

  const lab = exercises.find((e) => e.status === "in-progress");
  const lastClass = sessions.at(-1);
  const opensOn = lastClass ? format(lastClass.endsAt, tz, { day: "numeric", month: "long" }) : null;
  const weekday = sessions[0] ? format(sessions[0].startsAt, tz, { weekday: "long" }) : null;
  const quickCards = [
    {
      label: "Lab",
      title: lab ? lab.title : "Regal Lab",
      body: lab ? `You're on step ${lab.step} of ${lab.steps.length || 1}.` : "Your next exercise opens with its class.",
      action: lab ? "Continue" : "Open",
      href: "/lab",
    },
    {
      label: "Calendar",
      title: "Classes in your calendar",
      body: weekday
        ? `${sessions.length} classes, ${weekday}s at ${format(sessions[0].startsAt, tz, { hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "")}.`
        : "Classes appear here once they're scheduled.",
      action: "Manage",
      href: "/timetable",
    },
    {
      label: "Recordings",
      title: me.cohort.recordingsReleasedAt ? "Ready to watch" : "After graduation",
      body: me.cohort.recordingsReleasedAt
        ? `All ${sessions.length} classes are open.`
        : `All ${sessions.length} classes open${opensOn ? ` after ${opensOn}` : " after the course"}.`,
      action: "View",
      href: "/recordings",
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow={`${me.cohort.name}${week ? ` · Week ${week} of ${sessions.length}` : ""}`}
        title={`${greeting}, ${firstName}`}
        aside={<p className="text-muted">{format(now, tz, { weekday: "long", day: "numeric", month: "long" })}</p>}
      />

      {/* Next live class */}
      {next ? (
        <FeaturePanel className="mt-12 flex flex-col gap-8 px-8 py-10 md:px-12 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="flex items-center gap-2.5 font-medium text-teal-deep">
              <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
              {next.status === "live" ? "Live now" : "Next live class"}
            </p>
            <h2 className="mt-4 text-2xl md:text-[2rem]">{next.title}</h2>
            <p className="mt-4 text-muted">
              {sameDay(next.startsAt, now, tz) ? "Today" : shortDate(next.startsAt, tz)},{" "}
              {timeRange(next.startsAt, next.endsAt, tz)}
              {next.instructor && ` · with ${next.instructor}`}
            </p>
          </div>
          <div className="shrink-0">
            <p className="font-display text-2xl">
              {next.status === "live" || next.startsAt <= now ? "Started" : `Starts in ${until(now, next.startsAt)}`}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {canJoin && (
                <ButtonLink href="/live" arrow>
                  Join class
                </ButtonLink>
              )}
              <ButtonLink href="/timetable" variant="outline" className="bg-white">
                Add to calendar
              </ButtonLink>
            </div>
          </div>
        </FeaturePanel>
      ) : (
        <FeaturePanel className="mt-12 px-8 py-10 md:px-12">
          <h2 className="text-2xl md:text-[2rem]">No more live classes</h2>
          <p className="mt-4 text-muted">Your course&apos;s classes are over. Recordings are on the Recordings page.</p>
        </FeaturePanel>
      )}

      {/* Quick links */}
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {quickCards.map((card) => (
          <Card key={card.label} className="flex flex-col px-7 py-8">
            <p className="text-sm text-muted">{card.label}</p>
            <h3 className="mt-3 text-xl">{card.title}</h3>
            <p className="mt-4 text-[0.95rem] text-muted">{card.body}</p>
            <ArrowLink href={card.href} className="mt-5">
              {card.action}
            </ArrowLink>
          </Card>
        ))}
      </div>

      <div className="mt-16 grid gap-14 lg:grid-cols-[1.45fr_1fr] lg:gap-12">
        {/* Upcoming classes */}
        <section>
          <SectionHeader
            title="Next few weeks"
            action={
              <Link href="/timetable" className="text-sm font-medium text-teal-deep hover:text-teal">
                Full timetable
              </Link>
            }
          />
          {upcoming.length === 0 && <p className="mt-5 text-muted">No classes left.</p>}
          <ul>
            {upcoming.map((item) => (
              <li key={item.id} className="flex items-center gap-6 border-b border-line py-5 sm:gap-10">
                <div className="w-10 shrink-0 leading-none">
                  <p className="text-sm text-muted">{format(item.startsAt, tz, { weekday: "short" })}</p>
                  <p className="mt-1.5 font-display text-[1.75rem]">{format(item.startsAt, tz, { day: "numeric" })}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-muted">
                    {timeRange(item.startsAt, item.endsAt, tz)} · Week {item.week}
                  </p>
                </div>
                {item.status === "live" ? (
                  <Chip>Live</Chip>
                ) : (
                  sameDay(item.startsAt, now, tz) && <Chip>{hour >= 17 ? "Tonight" : "Today"}</Chip>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Course progress */}
        <section>
          <SectionHeader title="Your course" />
          <ol className="mt-5 space-y-4">
            {modules.map((mod) => (
              <li key={mod.title} className="flex items-center gap-3.5">
                <ModuleMark status={mod.status} />
                <span className={mod.status === "todo" ? "text-muted" : "text-ink"}>
                  {mod.title}
                  <span className="sr-only">
                    {mod.status === "done" ? " (completed)" : mod.status === "current" ? " (current)" : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}

function ModuleMark({ status }: { status: ModuleStatus }) {
  if (status === "done") {
    return (
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
        {Icons.check}
      </span>
    );
  }
  if (status === "current") {
    return (
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-teal" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-teal" />
      </span>
    );
  }
  return <span className="size-6 shrink-0 rounded-full border border-line-strong" aria-hidden="true" />;
}
