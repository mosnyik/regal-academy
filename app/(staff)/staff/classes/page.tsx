import type { Metadata } from "next";
import { FeaturePanel } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { cohortSessions, format, isOver, sameDay, shortDate, clock } from "@/lib/data/classes";
import { pickCohort, teachers } from "@/lib/data/staff";
import { can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { ClassesTable, type ClassRow } from "./ClassesTable";
import { ReleaseButton } from "./ReleaseButton";

export const metadata: Metadata = { title: "Classes" };

/* Staff view of a cohort's classes (design/09-admin-classes.png): who came,
   whether it was recorded, and what students thought of it. Recordings are
   released to students only once the cohort has ended. */
export default async function StaffClassesPage() {
  const me = await requireStaff();
  const { cohort } = await pickCohort();
  if (!cohort) {
    return <p className="text-muted">No cohorts yet. Run the seed or add a cohort in Supabase (see supabase/README.md).</p>;
  }
  const tz = cohort.timeZone;
  const now = new Date();
  const supabase = await createClient();
  const sessions = await cohortSessions(cohort.id);
  const ids = sessions.map((s) => s.id);

  const [{ count: enrolled }, { data: attendance }, { data: feedback }, { data: recordings }, instructors] = await Promise.all([
    supabase.from("cohort_members").select("user_id", { count: "exact", head: true }).eq("cohort_id", cohort.id).is("revoked_at", null),
    supabase.from("attendance").select("session_id").in("session_id", ids),
    supabase.from("class_feedback").select("session_id, rating").in("session_id", ids),
    supabase.from("recordings").select("session_id, status").in("session_id", ids),
    teachers(),
  ]);

  const countBy = <T extends { session_id: string }>(rows: T[] | null, id: string) =>
    (rows ?? []).filter((r) => r.session_id === id);

  const rows: ClassRow[] = sessions.map((s) => {
    const when = `${s.status === "live" || (sameDay(s.startsAt, now, tz) && !isOver(s, now)) ? "Today" : shortDate(s.startsAt, tz)} · ${clock(s.startsAt, tz)}`;
    const base = { id: s.id, week: s.week, title: s.title, when, instructor: s.instructor ?? "Not assigned" };
    const attended = countBy(attendance, s.id).length;
    const recorded = countBy(recordings, s.id).length > 0;
    if (s.status === "live") return { ...base, status: "live", attending: attended, recording: recorded };
    if (isOver(s, now)) {
      const ratings = countBy(feedback, s.id).map((f) => (f as { rating: number }).rating);
      const minutes =
        s.startedAt && s.endedAt ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000) : null;
      return {
        ...base,
        status: "held",
        attended,
        minutes,
        recorded,
        rating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
        replies: ratings.length,
      };
    }
    return { ...base, status: "upcoming" };
  });

  const current = sessions.find((s) => !isOver(s, now));
  const ended = cohort.endsOn <= now.toISOString().slice(0, 10);
  const endsOn = format(new Date(`${cohort.endsOn}T12:00:00Z`), "UTC", { day: "numeric", month: "long" });

  return (
    <>
      <ClassesTable
        eyebrow={`${cohort.name}${current?.week ? ` · Week ${current.week} of ${sessions.length}` : ""}`}
        cohortId={cohort.id}
        timeZone={tz}
        rows={rows}
        enrolled={enrolled ?? 0}
        instructors={instructors}
        canSchedule={can(me.role, "schedule")}
      />

      {can(me.role, "recordings") && (
        <FeaturePanel className="mt-12 flex flex-col gap-7 px-7 py-9 md:px-12 md:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-medium text-teal-deep">Recordings</p>
            <h2 className="mt-3 text-2xl md:text-[1.75rem]">
              {cohort.recordingsReleasedAt
                ? "Recordings are released to students."
                : ended
                  ? "The cohort has ended. Recordings can be released."
                  : `Release opens when the cohort ends on ${endsOn}.`}
            </h2>
            <p className="mt-4 max-w-[62ch] leading-relaxed text-muted">
              Mux records every class. Recordings stay private until you release them, then this cohort&apos;s students
              can watch them, protected by signed links and DRM.
            </p>
          </div>
          {!cohort.recordingsReleasedAt && (
            <ReleaseButton
              cohortId={cohort.id}
              cohortName={cohort.name}
              enabled={ended}
              note={ended ? undefined : `Available from ${endsOn}`}
            />
          )}
        </FeaturePanel>
      )}
    </>
  );
}
