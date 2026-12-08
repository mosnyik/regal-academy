"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { zonedTimeToUtc } from "@/lib/calendar";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const CLASS_HOURS = 3;

export type ScheduleResult = { ok: true; title: string } | { ok: false; error: string };

/* Adds a class to a cohort. It shows in every student's timetable and
   calendar feed at once. Admins and the owner only. */
export async function scheduleClass(form: FormData): Promise<ScheduleResult> {
  await requireStaff("schedule");
  const cohortId = String(form.get("cohort") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const date = String(form.get("date") ?? "");
  const time = String(form.get("time") ?? "");
  const instructor = String(form.get("instructor") ?? "") || null;
  if (!title || title.length > 120) return { ok: false, error: "Give the class a title (up to 120 characters)." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return { ok: false, error: "Choose a date and a start time." };
  }

  const supabase = await createClient();
  const { data: cohort } = await supabase.from("cohorts").select("time_zone").eq("id", cohortId).single();
  if (!cohort) return { ok: false, error: "That cohort no longer exists." };
  const startsAt = zonedTimeToUtc(date, time, cohort.time_zone);
  const endsAt = new Date(startsAt.getTime() + CLASS_HOURS * 3600_000);

  const { error } = await supabase.from("sessions").insert({
    cohort_id: cohortId,
    title,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    instructor_id: instructor,
  });
  if (error) return { ok: false, error: "The class wasn't saved. Try again." };
  revalidatePath("/staff/classes");
  return { ok: true, title };
}

/* Opens a cohort's recordings to its students. Only after the cohort has
   ended (the architecture doc: recordings stay private during the cohort).
   Videos stay on Mux, signed and DRM-protected; this only lets students
   ask for playback tokens. */
export async function releaseRecordings(cohortId: string): Promise<{ ok: boolean; error?: string }> {
  const me = await requireStaff("recordings");
  const supabase = await createClient();
  const { data: cohort } = await supabase.from("cohorts").select("ends_on, recordings_released_at").eq("id", cohortId).maybeSingle();
  if (!cohort) return { ok: false, error: "Cohort not found." };
  if (cohort.recordings_released_at) return { ok: true };
  if (cohort.ends_on > new Date().toISOString().slice(0, 10)) {
    return { ok: false, error: "Recordings can be released once the cohort has ended." };
  }
  const { error } = await supabase
    .from("cohorts")
    .update({ recordings_released_at: new Date().toISOString() })
    .eq("id", cohortId);
  if (error) return { ok: false, error: "The recordings weren't released. Try again." };
  await adminClient().from("audit_log").insert({ actor_id: me.id, action: "recordings_released", target: cohortId });
  revalidatePath("/staff/classes");
  return { ok: true };
}
