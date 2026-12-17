import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { cohortSessions } from "@/lib/data/classes";
import { pickCohort } from "@/lib/data/staff";
import { cohortRoster } from "@/lib/data/students";
import { STUDENT_MAX_DEVICES } from "@/lib/sign-in";
import { StudentsAdmin } from "./StudentsAdmin";

export const metadata: Metadata = { title: "Students" };

/* Admin view of a cohort's students (design/10-admin-students.png): who has
   joined, their devices and attendance, capture alerts, and revoking or
   restoring access. Pick another cohort with ?cohort=<id>. */
export default async function StaffStudentsPage(props: PageProps<"/staff/students">) {
  await requireStaff("students");
  const { cohort: requested } = await props.searchParams;
  const { all, cohort } = await pickCohort(typeof requested === "string" ? requested : null);
  if (!cohort) {
    return <p className="text-muted">No cohorts yet. Run the seed or add a cohort in Supabase (see supabase/README.md).</p>;
  }
  const sessions = await cohortSessions(cohort.id);
  const { students, classesHeld, welcome } = await cohortRoster(cohort, sessions);

  return (
    <StudentsAdmin
      key={cohort.id}
      welcome={welcome}
      cohorts={all.map((c) => ({ id: c.id, name: c.name }))}
      cohortId={cohort.id}
      students={students}
      limits={{ maxDevices: STUDENT_MAX_DEVICES, classesHeld }}
    />
  );
}
