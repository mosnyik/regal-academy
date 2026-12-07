import type { Metadata } from "next";
import { FeaturePanel, buttonClass } from "@/components/ui";
import { classResults, cohortAdmin, instructors, liveClass, timetable } from "@/lib/mock";
import { ClassesTable, type ClassRow } from "./ClassesTable";

export const metadata: Metadata = { title: "Classes" };

/* Admin view of the cohort's classes (design/09-admin-classes.png): who
   came, whether it was recorded, and what students thought of it. Recordings
   are released to students only once the cohort has ended. */
export default function StaffClassesPage() {
  const rows: ClassRow[] = timetable.sessions.map((s) => {
    const result = classResults[s.week];
    const base = {
      id: `week-${s.week}`,
      week: s.week,
      title: s.title,
      date: s.date,
      time: timetable.startTime,
      instructor: result?.instructor ?? liveClass.instructor,
    };
    if (result) return { ...base, status: "held" as const, ...result };
    if (s.status === "tonight") return { ...base, status: "live" as const, attending: liveClass.attendees };
    return { ...base, status: "upcoming" as const };
  });

  const current = rows.find((r) => r.status === "live") ?? rows.find((r) => r.status === "upcoming");
  const ended = cohortAdmin.today >= cohortAdmin.endsOn;
  const endsOn = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${cohortAdmin.endsOn}T12:00:00Z`),
  );

  return (
    <>
      <ClassesTable
        eyebrow={`${cohortAdmin.name} · Week ${current?.week ?? timetable.sessions.length} of ${timetable.sessions.length}`}
        rows={rows}
        enrolled={cohortAdmin.enrolled}
        instructors={instructors}
      />

      <FeaturePanel className="mt-12 flex flex-col gap-7 px-7 py-9 md:px-12 md:py-12 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-medium text-teal-deep">Recordings</p>
          <h2 className="mt-3 text-2xl leading-snug md:text-[1.75rem]">
            {ended ? "The cohort has ended. Recordings can be released." : `Release opens when the cohort ends on ${endsOn}.`}
          </h2>
          <p className="mt-4 max-w-[62ch] leading-relaxed text-muted">
            Then upload the {timetable.sessions.length} files to YouTube as Unlisted and paste each video link here.
          </p>
        </div>
        {/* TODO(recordings): the release flow, once storage and the cohort's end are real. */}
        <button
          type="button"
          disabled={!ended}
          title={ended ? undefined : `Available from ${endsOn}`}
          className={buttonClass("primary", "lg", "shrink-0 self-start lg:self-auto")}
        >
          Release recordings
        </button>
      </FeaturePanel>
    </>
  );
}
