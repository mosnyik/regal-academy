"use server";

import { findInvite } from "@/lib/invites";
import { adminClient } from "@/lib/supabase/admin";
import { MAX_PASSWORD, MIN_PASSWORD } from "./rules";

/* Accepting a staff invitation: the invited person confirms their name and
   sets their own password (at least 12 characters, see the architecture doc,
   "Staff join by invitation from the owner"). Their account is a Supabase
   Auth user with the invite's role. They then sign in like any staff
   member: email, password, and a 6-digit code sent to their email. */

export type InviteState =
  | { status: "idle" }
  | { status: "error"; name: string; errors: { name?: string; password?: string; confirm?: string; form?: string } }
  | { status: "done"; email: string };

const INVALID = "This invitation is no longer valid. Ask the academy owner to send a new one.";

export async function acceptInvite(_prev: InviteState, form: FormData): Promise<InviteState> {
  const token = String(form.get("token") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  // Check the token again here: the page may have been open a while.
  const invite = await findInvite(token);
  if (invite.status !== "pending") return { status: "error", name, errors: { form: INVALID } };

  const errors: { name?: string; password?: string; confirm?: string } = {};
  if (!name) errors.name = "Enter your name as students should see it.";
  if (password.length < MIN_PASSWORD) {
    errors.password = `Use at least ${MIN_PASSWORD} characters.`;
  } else if (password.length > MAX_PASSWORD) {
    errors.password = `Use at most ${MAX_PASSWORD} characters.`;
  } else if (password.trim().toLowerCase() === invite.email.toLowerCase()) {
    errors.password = "Don't use your email as your password.";
  }
  if (!errors.password && confirm !== password) errors.confirm = "The two passwords don't match.";
  if (Object.keys(errors).length > 0) return { status: "error", name, errors };

  const db = adminClient();
  // Claim the invite first, so the link can't be used twice at once.
  const { data: claimed } = await db
    .from("staff_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id)
    .is("accepted_at", null)
    .select("id")
    .maybeSingle();
  if (!claimed) return { status: "error", name, errors: { form: INVALID } };

  const { data: created, error } = await db.auth.admin.createUser({
    email: invite.email,
    password,
    email_confirm: true,
  });
  if (error || !created.user) {
    await db.from("staff_invites").update({ accepted_at: null }).eq("id", invite.id);
    return {
      status: "error",
      name,
      errors: {
        form: /already|exists|registered/i.test(error?.message ?? "")
          ? "That email already has an account. Ask the academy owner to change its role instead."
          : "Your account wasn't created. Try again in a moment.",
      },
    };
  }

  const { error: userError } = await db
    .from("users")
    .insert({ id: created.user.id, email: invite.email, name, role: invite.role, status: "active" });
  if (userError) {
    await db.auth.admin.deleteUser(created.user.id);
    await db.from("staff_invites").update({ accepted_at: null }).eq("id", invite.id);
    return { status: "error", name, errors: { form: "Your account wasn't created. Try again in a moment." } };
  }
  await db
    .from("audit_log")
    .insert({ actor_id: created.user.id, action: "invite_accepted", target: invite.id, meta: { role: invite.role } });

  return { status: "done", email: invite.email };
}
