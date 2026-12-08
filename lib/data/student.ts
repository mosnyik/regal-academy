import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isOver, nextSession, sameDay, type ClassSession } from "./classes";

/* What the student pages read about the signed-in student. Every query runs
   as the student, so Row Level Security limits it to their own rows and
   their cohort's. */

/* Which of these classes the student attended. */
export async function attendedSessionIds(userId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase.from("attendance").select("session_id").eq("user_id", userId);
  return new Set((data ?? []).map((r) => r.session_id as string));
}

export type SessionStatus = "attended" | "missed" | "tonight" | "upcoming";

/* How a class reads on the timetable for this student. A live class, or one
   later today, is "tonight". */
export function studentStatus(s: ClassSession, now: Date, attended: Set<string>, timeZone: string): SessionStatus {
  if (s.status === "live") return "tonight";
  if (isOver(s, now)) return attended.has(s.id) ? "attended" : "missed";
  return sameDay(s.startsAt, now, timeZone) ? "tonight" : "upcoming";
}

export type ModuleStatus = "done" | "current" | "todo";

/* The course's modules, marked done once all their classes are over, and
   current for the next class's module. */
export async function courseModules(cohortId: string, sessions: ClassSession[], now: Date) {
  const supabase = await createClient();
  const { data: cohort } = await supabase.from("cohorts").select("course_id").eq("id", cohortId).single();
  const { data } = await supabase
    .from("modules")
    .select("id, title, position")
    .eq("course_id", cohort?.course_id ?? "")
    .order("position");
  const current = nextSession(sessions, now)?.moduleId ?? null;
  return (data ?? []).map((m): { title: string; status: ModuleStatus } => {
    const own = sessions.filter((s) => s.moduleId === m.id);
    const status: ModuleStatus =
      m.id === current ? "current" : own.length > 0 && own.every((s) => isOver(s, now)) ? "done" : "todo";
    return { title: m.title as string, status };
  });
}

/* ---------------------------------------------------------------- Lab */

export type ExerciseStatus = "reviewed" | "submitted" | "in-progress" | "locked";

export type Exercise = {
  id: string;
  week: number;
  title: string;
  topic: string;
  module: string;
  brief: string;
  steps: string[];
  status: ExerciseStatus;
  step: number;
  dueOn: string | null;
};

export async function labExercises(userId: string, cohortId: string): Promise<Exercise[]> {
  const supabase = await createClient();
  const { data: cohort } = await supabase.from("cohorts").select("course_id").eq("id", cohortId).single();
  const [{ data: exercises }, { data: progress }] = await Promise.all([
    supabase
      .from("lab_exercises")
      .select("id, week, title, topic, module, brief, step_names")
      .eq("course_id", cohort?.course_id ?? "")
      .order("week"),
    supabase.from("lab_progress").select("exercise_id, status, step, due_on").eq("user_id", userId),
  ]);
  const mine = new Map((progress ?? []).map((p) => [p.exercise_id as string, p]));
  return (exercises ?? []).map((e) => {
    const p = mine.get(e.id);
    return {
      id: e.id,
      week: e.week,
      title: e.title,
      topic: e.topic,
      module: e.module,
      brief: e.brief,
      steps: e.step_names ?? [],
      status: (p?.status as ExerciseStatus) ?? "locked",
      step: p?.step ?? 1,
      dueOn: p?.due_on ?? null,
    };
  });
}

export type LabFeedback = { week: number; coach: string; createdAt: Date; quote: string; points: string[] };

export async function latestLabFeedback(userId: string, exercises: Exercise[]): Promise<LabFeedback | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lab_feedback")
    .select("exercise_id, coach_id, quote, points, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const { data: coach } = await supabase.from("people").select("name").eq("id", data.coach_id ?? "").maybeSingle();
  return {
    week: exercises.find((e) => e.id === data.exercise_id)?.week ?? 0,
    coach: coach?.name ?? "Your coach",
    createdAt: new Date(data.created_at),
    quote: data.quote,
    points: data.points ?? [],
  };
}
