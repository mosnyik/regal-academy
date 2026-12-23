"use server";

import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string };

const MIN = 10;
const MAX = 200;

/* Changes the signed-in user's password. A student's lives in the marketing
   site's enrollments row (the same scrypt format it writes); staff use
   Supabase Auth's. */
export async function changePassword(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const min = viewer.role === "student" ? MIN : 12;
  if (password.length < min || password.length > MAX) return { error: `Use ${min} to ${MAX} characters.` };
  if (password.trim().toLowerCase() === viewer.email) return { error: "Don't use your email as your password." };
  if (password !== confirm) return { error: "The two passwords don't match." };

  if (viewer.role === "student") {
    const supabase = await createClient();
    const { data: member } = await supabase
      .from("cohort_members")
      .select("application_id")
      .eq("user_id", viewer.id)
      .not("application_id", "is", null)
      .order("enrolled_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!member?.application_id) return { error: "We couldn't find your enrollment. Contact the academy." };
    const { error } = await adminClient()
      .from("enrollments")
      .update({ password_hash: await hashPassword(password), must_change_password: false })
      .eq("id", member.application_id);
    if (error) return { error: "Your password wasn't changed. Try again." };
  } else {
    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { error: "Your password wasn't changed. Try again." };
  }
  await adminClient().from("audit_log").insert({ actor_id: viewer.id, action: "password_changed", target: viewer.id });
  redirect(viewer.role === "student" ? "/dashboard" : "/staff");
}
