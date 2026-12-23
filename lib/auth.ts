import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, type Permission, type StaffRole } from "@/lib/roles";

export type AccountRole = "student" | StaffRole;

export type Viewer = {
  id: string;
  email: string;
  name: string;
  role: AccountRole;
  /* The Supabase session on this device (its devices row). */
  sessionId: string;
};

export type StudentViewer = Viewer & {
  role: "student";
  cohort: { id: string; courseId: string; name: string; startsOn: string; endsOn: string; timeZone: string; recordingsReleasedAt: string | null };
};

/* The session's verified JWT claims, or null. */
const sessionClaims = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  return claims?.sub && claims.session_id ? claims : null;
});

/* Who is signed in on this request, or null. Checks the session's JWT, then
   that the account and this device haven't been revoked: a revoked device
   is refused at once, without waiting for its token to expire. Cached for
   the length of one request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const claims = await sessionClaims();
  if (!claims) return null;

  const supabase = await createClient();
  const [{ data: user }, { data: device }] = await Promise.all([
    supabase.from("users").select("id, email, name, role, status").eq("id", claims.sub).maybeSingle(),
    supabase.from("devices").select("revoked_at").eq("auth_session_id", claims.session_id).maybeSingle(),
  ]);
  if (!user || user.status === "revoked") return null;
  if (!device || device.revoked_at) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sessionId: claims.session_id as string,
  };
});

/* A student page: the signed-in student and their cohort, or off to sign in. */
export const requireStudent = cache(async (): Promise<StudentViewer> => {
  const claims = await sessionClaims();
  if (!claims) redirect("/sign-in");

  // Read together to save a round trip; the cohort is used only once the
  // account and device have passed.
  const supabase = await createClient();
  const [viewer, { data }] = await Promise.all([
    getViewer(),
    supabase
      .from("cohort_members")
      .select("cohort:cohorts(id, course_id, name, starts_on, ends_on, time_zone, recordings_released_at)")
      .eq("user_id", claims.sub)
      .is("revoked_at", null)
      .order("enrolled_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!viewer) redirect("/sign-in");
  if (viewer.role !== "student") redirect("/staff");

  const cohort = data?.cohort as unknown as
    | { id: string; course_id: string; name: string; starts_on: string; ends_on: string; time_zone: string; recordings_released_at: string | null }
    | null
    | undefined;
  if (!cohort) redirect("/sign-in?reason=no-cohort");

  return {
    ...viewer,
    role: "student",
    cohort: {
      id: cohort.id,
      courseId: cohort.course_id,
      name: cohort.name,
      startsOn: cohort.starts_on,
      endsOn: cohort.ends_on,
      timeZone: cohort.time_zone,
      recordingsReleasedAt: cohort.recordings_released_at,
    },
  };
});

/* A staff page: the signed-in staff member, optionally with a permission
   (lib/roles.ts). Students go to their dashboard; staff without the
   permission go to the classes page. */
export async function requireStaff(permission?: Permission): Promise<Viewer & { role: StaffRole }> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (viewer.role === "student") redirect("/dashboard");
  const staff = viewer as Viewer & { role: StaffRole };
  if (permission && !can(staff.role, permission)) redirect("/staff/classes");
  return staff;
}
