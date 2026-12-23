import "server-only";
import { cacheLife } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";

/* Course content: the same for everyone, and rarely changed, so it's kept in
   memory for up to an hour instead of read on every page. Uses the secret
   key because cached functions can't read the user's cookies; every signed-in
   user may read these tables anyway. Never cache anything about a person
   here. Errors throw, so a failed read isn't cached as an empty list. */

export async function moduleRows(courseId: string) {
  "use cache";
  cacheLife("hours");
  const { data, error } = await adminClient()
    .from("modules")
    .select("id, title")
    .eq("course_id", courseId)
    .order("position");
  if (error) throw new Error(`Modules: ${error.message}`);
  return data as { id: string; title: string }[];
}

export async function exerciseRows(courseId: string) {
  "use cache";
  cacheLife("hours");
  const { data, error } = await adminClient()
    .from("lab_exercises")
    .select("id, week, title, topic, module, brief, step_names")
    .eq("course_id", courseId)
    .order("week");
  if (error) throw new Error(`Lab exercises: ${error.message}`);
  return data as {
    id: string; week: number; title: string; topic: string; module: string; brief: string; step_names: string[] | null;
  }[];
}
