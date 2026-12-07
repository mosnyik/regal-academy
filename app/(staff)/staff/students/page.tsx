import type { Metadata } from "next";
import { cohortOptions, cohortStudents, studentLimits } from "@/lib/mock";
import { StudentsAdmin } from "./StudentsAdmin";

export const metadata: Metadata = { title: "Students" };

/* Admin view of a cohort's students (design/10-admin-students.png): who has
   joined, their devices and attendance, capture alerts, and revoking or
   restoring access. See the architecture doc, "Login with a shared password". */
export default function StaffStudentsPage() {
  return <StudentsAdmin cohorts={cohortOptions} initialStudents={cohortStudents} limits={studentLimits} />;
}
