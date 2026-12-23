import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cohortSessions, format, isOver } from "./classes";
import type { CohortStudent } from "@/app/(staff)/staff/students/types";

/* A cohort's roster for the staff students page: everyone with an academy
   account in the cohort, plus students who paid on the marketing site but
   haven't signed in yet ("invited"). Call only after requireStaff("students"). */
export async function cohortRoster(cohort: { id: string; name: string; timeZone: string }) {
  const supabase = await createClient();
  const now = new Date();

  // Everything that needs only the cohort, at once. Keep the existing roster
  // readable during deployment, but disable sending if either delivery
  // tracking or the switch is unavailable.
  const [
    sessions,
    { data: members, error: membersError },
    { data: applications, error: applicationsError },
    control,
    tracking,
  ] = await Promise.all([
    cohortSessions(cohort.id),
    supabase
      .from("cohort_members")
      .select("user_id, application_id, revoked_at, user:users(id, name, email, status)")
      .eq("cohort_id", cohort.id),
    // The marketing site's paid enrollments for this cohort (secret key: it has no policies).
    adminClient()
      .from("enrollments")
      .select("id, full_name, email, username")
      .eq("cohort", cohort.name)
      .not("paid_at", "is", null)
      .not("password_hash", "is", null),
    adminClient().from("welcome_email_controls").select("enabled").eq("cohort", cohort.name).maybeSingle(),
    adminClient().from("enrollments")
      .select("id, login_sent_at, login_email_error, login_claimed_at, must_change_password, balance_due, second_payment_on")
      .eq("cohort", cohort.name).not("paid_at", "is", null),
  ]);
  const held = sessions.filter((s) => isOver(s, now) || s.status === "live");
  const heldIds = held.map((s) => s.id);
  const userIds = (members ?? []).map((m) => m.user_id as string);

  const [{ data: devices }, { data: attendance }, { data: alerts }] = await Promise.all([
    supabase.from("devices").select("id, user_id, label, last_seen_at").in("user_id", userIds).is("revoked_at", null),
    // Counted by the database: listing the rows would stop at Supabase's 1,000-row limit.
    supabase.from("users").select("id, attendance(count)").in("id", userIds).in("attendance.session_id", heldIds),
    supabase
      .from("audit_log")
      .select("id, target, meta, created_at")
      .eq("action", "capture_alert")
      .in("target", userIds)
      .order("created_at", { ascending: false }),
  ]);

  const attended = new Map(
    ((attendance ?? []) as unknown as { id: string; attendance: { count: number }[] }[]).map((u) => [u.id, u.attendance[0]?.count ?? 0]),
  );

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
      attended: attended.get(user.id) ?? 0,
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

  const available = !control.error && !tracking.error && !membersError && !applicationsError;
  const welcome = { enabled: available && control.data?.enabled === true, available };
  const status = new Map<string, CohortStudent["welcome"]>();
  for (const row of tracking.data ?? []) {
    const age = Date.now() - Date.parse(row.login_claimed_at);
    if (row.login_sent_at) status.set(row.id, "sent");
    else if (row.must_change_password) status.set(row.id, row.login_claimed_at
      ? age < 1800000 ? "sending" : "failed"
      : row.login_email_error ? "failed" : "pending");
  }
  for (const s of signedUp) {
    if (s.applicationId && status.get(s.applicationId) === "sent") s.welcome = "sent";
  }
  const known = new Set(signedUp.map((s) => s.email));
  const pending: CohortStudent[] = (applications ?? [])
    .map((a) => ({ ...a, login: String(a.username ?? a.email).toLowerCase() }))
    .filter((a) => !known.has(a.login))
    .map((a) => ({
      userId: null,
      applicationId: a.id,
      welcome: status.get(a.id),
      key: `application-${a.id}`,
      name: a.full_name || a.login,
      email: a.login,
      status: "invited" as const,
      attended: 0,
      devices: [],
      captureAlerts: [],
    }));

  return { welcome, students: [...pending, ...signedUp].sort((a, b) => a.name.localeCompare(b.name)), classesHeld: held.length };
}
