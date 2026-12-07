import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/Icons";
import { ArrowLink, ButtonLink, Card, Chip, FeaturePanel, PageHeader, SectionHeader } from "@/components/ui";
import { modules, nextClass, quickCards, student, upcoming, type ModuleStatus } from "@/lib/mock";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        eyebrow={`${student.cohort} · Week ${student.week} of ${student.totalWeeks}`}
        title={`Evening, ${student.firstName}`}
        aside={<p className="text-muted">{student.today}</p>}
      />

      {/* Next live class */}
      <FeaturePanel className="mt-12 flex flex-col gap-8 px-8 py-10 md:px-12 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <p className="flex items-center gap-2.5 font-medium text-teal-deep">
            <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
            Next live class
          </p>
          <h2 className="mt-4 text-2xl leading-snug md:text-[2rem]">{nextClass.title}</h2>
          <p className="mt-4 text-muted">
            {nextClass.when} · with {nextClass.instructor}
          </p>
        </div>
        <div className="shrink-0">
          <p className="font-display text-2xl font-medium tracking-[-0.02em]">Starts in {nextClass.startsIn}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink href="/live" arrow>
              Join class
            </ButtonLink>
            <ButtonLink href="/timetable" variant="outline" className="bg-white">
              Add to calendar
            </ButtonLink>
          </div>
        </div>
      </FeaturePanel>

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
          <ul>
            {upcoming.map((item) => (
              <li key={`${item.week}`} className="flex items-center gap-6 border-b border-line py-5 sm:gap-10">
                <div className="w-10 shrink-0 leading-none">
                  <p className="text-sm text-muted">{item.day}</p>
                  <p className="mt-1.5 font-display text-[1.75rem] font-medium tracking-[-0.02em]">{item.date}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-muted">
                    {item.time} · Week {item.week}
                  </p>
                </div>
                {item.tag && <Chip>{item.tag}</Chip>}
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
