import "server-only";
import { createClient } from "@/lib/supabase/server";

/* Shared reads for the staff pages. They run as the signed-in staff member;
   Row Level Security lets staff read every cohort. */

export type CohortSummary = {
  id: string;
  name: string;
  startsOn: string;
  endsOn: string;
  timeZone: string;
  recordingsReleasedAt: string | null;
};

/* All cohorts, newest first. */
export async function cohorts(): Promise<CohortSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cohorts")
    .select("id, name, starts_on, ends_on, time_zone, recordings_released_at")
    .order("starts_on", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    startsOn: c.starts_on,
    endsOn: c.ends_on,
    timeZone: c.time_zone,
    recordingsReleasedAt: c.recordings_released_at,
  }));
}

/* The cohort a staff page shows: ?cohort=<id> if given, else the current
   one (running today, else the most recent). */
export async function pickCohort(requested?: string | null) {
  const all = await cohorts();
  const today = new Date().toISOString().slice(0, 10);
  const chosen =
    all.find((c) => c.id === requested) ??
    all.find((c) => c.startsOn <= today && today <= c.endsOn) ??
    all[0] ??
    null;
  return { all, cohort: chosen };
}

/* Staff who can teach, for the instructor picker. */
export async function teachers() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("users")
    .select("id, name")
    .in("role", ["instructor", "admin", "owner"])
    .neq("status", "revoked")
    .order("name");
  return (data ?? []) as { id: string; name: string }[];
}
