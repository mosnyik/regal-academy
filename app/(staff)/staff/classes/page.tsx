import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { cohortSessions, isOver, sameDay, shortDate, clock } from "@/lib/data/classes";
import { pickCohort, teachers } from "@/lib/data/staff";
import { can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { ClassesTable, type ClassRow } from "./ClassesTable";

export const metadata: Metadata = { title: "Classes" };

/* Staff view of a cohort's classes (design/09-admin-classes.png): who came,
   whether it was recorded, and what students thought of it. Each
   recording opens to students by itself once the class has ended. */
export default async function StaffClassesPage() {
  const me = await requireStaff();
  const { cohort } = await pickCohort();
  if (!cohort) {
    return <p className="text-muted">No cohorts yet. Run the seed or add a cohort in Supabase (see supabase/README.md).</p>;
  }
  const tz = cohort.timeZone;
  const now = new Date();
  const supabase = await createClient();

  const [sessions, { count: enrolled }, { data: tallies }, instructors] = await Promise.all([
    cohortSessions(cohort.id),
    supabase.from("cohort_members").select("user_id", { count: "exact", head: true }).eq("cohort_id", cohort.id).is("revoked_at", null),
    // Per class, counted by the database: listing the rows would stop at Supabase's 1,000-row limit.
    supabase.from("sessions").select("id, attendance(count), class_feedback(rating), recordings(count)").eq("cohort_id", cohort.id),
    teachers(),
  ]);

  type Tally = { id: string; attendance: { count: number }[]; class_feedback: { rating: number }[]; recordings: { count: number }[] };
  const tally = new Map(((tallies ?? []) as unknown as Tally[]).map((t) => [t.id, t]));

  const rows: ClassRow[] = sessions.map((s) => {
    const when = `${s.status === "live" || (sameDay(s.startsAt, now, tz) && !isOver(s, now)) ? "Today" : shortDate(s.startsAt, tz)} · ${clock(s.startsAt, tz)}`;
    const base = { id: s.id, week: s.week, title: s.title, when, instructor: s.instructor ?? "Not assigned" };
    const attended = tally.get(s.id)?.attendance[0]?.count ?? 0;
    const recorded = (tally.get(s.id)?.recordings[0]?.count ?? 0) > 0;
    if (s.status === "live") return { ...base, status: "live", attending: attended, recording: recorded };
    if (isOver(s, now)) {
      const ratings = (tally.get(s.id)?.class_feedback ?? []).map((f) => f.rating);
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

    </>
  );
}
