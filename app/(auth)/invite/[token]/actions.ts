"use server";

import { staffInvites } from "@/lib/mock";
import { MAX_PASSWORD, MIN_PASSWORD } from "./rules";

/* Accepting a staff invitation: the invited person confirms their name and
   sets their own password (at least 12 characters, see the architecture doc,
   "Staff join by invitation from the owner"). They then sign in like any
   staff member: email, password, and a 6-digit code sent to their email. */

export type InviteState =
  | { status: "idle" }
  | { status: "error"; name: string; errors: { name?: string; password?: string; confirm?: string; form?: string } }
  | { status: "done"; email: string };

export async function acceptInvite(_prev: InviteState, form: FormData): Promise<InviteState> {
  const token = String(form.get("token") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  // Check the token again here: the page may have been open a while.
  const invite = staffInvites.find((i) => i.token === token);
  if (!invite || invite.status !== "pending") {
    return {
      status: "error",
      name,
      errors: { form: "This invitation is no longer valid. Ask the academy owner to send a new one." },
    };
  }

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

  // TODO(auth): in one transaction, create the staff account with the
  // password hashed (argon2id or bcrypt), give it the invite's role, mark the
  // invite accepted so the link can't be used twice, and write audit_log.
  return { status: "done", email: invite.email };
}
