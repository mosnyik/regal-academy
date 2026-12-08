import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { format, isOver, type ClassSession } from "./classes";
import type { CohortStudent } from "@/app/(staff)/staff/students/types";

/* A cohort's roster for the staff students page: everyone with an academy
   account in the cohort, plus students who paid on the marketing site but
   haven't signed in yet ("invited"). Call only after requireStaff("students"). */
export async function cohortRoster(cohort: { id: string; name: string; timeZone: string }, sessions: ClassSession[]) {
  const supabase = await createClient();
  const now = new Date();
  const held = sessions.filter((s) => isOver(s, now) || s.status === "live");
  const heldIds = held.map((s) => s.id);

  const { data: members } = await supabase
    .from("cohort_members")
    .select("user_id, application_id, revoked_at, user:users(id, name, email, status)")
    .eq("cohort_id", cohort.id);
  const userIds = (members ?? []).map((m) => m.user_id as string);

  const [{ data: devices }, { data: attendance }, { data: alerts }, { data: applications }] = await Promise.all([
    supabase.from("devices").select("id, user_id, label, last_seen_at").in("user_id", userIds).is("revoked_at", null),
    supabase.from("attendance").select("user_id, session_id").in("session_id", heldIds),
    supabase
      .from("audit_log")
      .select("id, target, meta, created_at")
      .eq("action", "capture_alert")
      .in("target", userIds)
      .order("created_at", { ascending: false }),
    // The marketing site's paid enrollments for this cohort (secret key: it has no policies).
    adminClient()
      .from("enrollments")
      .select("id, full_name, email, username")
      .eq("cohort", cohort.name)
      .not("paid_at", "is", null)
      .not("password_hash", "is", null),
  ]);

  const when = (iso: string) =>
    format(new Date(iso), cohort.timeZone, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const signedUp: CohortStudent[] = (members ?? []).map((m) => {
    const user = m.user as unknown as { id: string; name: string; email: string; status: string };
    const revoked = Boolean(m.revoked_at) || user.status === "revoked";
    return {
      userId: user.id,
      applicationId: m.application_id,
      key: user.id,
      name: user.name,
      email: user.email,
      status: revoked ? "revoked" : user.status === "invited" ? "invited" : "active",
      attended: (attendance ?? []).filter((a) => a.user_id === user.id).length,
      devices: (devices ?? [])
        .filter((d) => d.user_id === user.id)
        .map((d) => ({ id: d.id, label: d.label, lastSeen: when(d.last_seen_at) })),
      captureAlerts: (alerts ?? [])
        .filter((a) => a.target === user.id)
        .map((a) => ({
          id: String(a.id),
          what: (a.meta as { what?: string })?.what ?? "Screen capture detected during class",
          when: when(a.created_at),
        })),
    };
  });

  const known = new Set(signedUp.map((s) => s.email));
  const pending: CohortStudent[] = (applications ?? [])
    .map((a) => ({ ...a, login: String(a.username ?? a.email).toLowerCase() }))
    .filter((a) => !known.has(a.login))
    .map((a) => ({
      userId: null,
      applicationId: a.id,
      key: `application-${a.id}`,
      name: a.full_name || a.login,
      email: a.login,
      status: "invited" as const,
      attended: 0,
      devices: [],
      captureAlerts: [],
    }));

  return { students: [...pending, ...signedUp].sort((a, b) => a.name.localeCompare(b.name)), classesHeld: held.length };
}
