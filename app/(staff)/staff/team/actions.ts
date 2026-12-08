"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { newInviteToken } from "@/lib/invites";
import { appUrl, sendMail } from "@/lib/mail";
import type { StaffRole } from "@/lib/roles";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/* Team management: the owner only (the "team" permission). A changed role
   or a removal takes effect at the member's next request, since every page
   reads the role from the database (lib/auth.ts). */

export type TeamResult = { ok: true; notice: string } | { ok: false; error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ASSIGNABLE: StaffRole[] = ["instructor", "admin"];

export async function inviteMember(form: FormData): Promise<TeamResult> {
  const me = await requireStaff("team");
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role") ?? "") as StaffRole;
  if (!name) return { ok: false, error: "Enter their name." };
  if (!EMAIL.test(email)) return { ok: false, error: "Enter a valid email address." };
  if (!ASSIGNABLE.includes(role)) return { ok: false, error: "Choose a role." };

  const supabase = await createClient();
  const { data: existing } = await supabase.from("users").select("id").eq("email", email).maybeSingle();
  if (existing) return { ok: false, error: "That email already has an account." };

  const { token, hash } = newInviteToken();
  const { error } = await supabase
    .from("staff_invites")
    .insert({ email, name, role, token_hash: hash, invited_by: me.id });
  if (error) return { ok: false, error: "The invitation wasn't saved. Try again." };

  const link = `${appUrl()}/invite/${token}`;
  const sent = await sendMail({
    to: email,
    subject: "You're invited to Regal Cyber Academy",
    text: `Hi ${name.split(/\s+/)[0]},

${me.name} has invited you to join Regal Cyber Academy as ${role === "admin" ? "an Admin" : "an Instructor"}. Set up your account here:
${link}

The link works once, for 7 days.

Regal Cyber Academy`,
  });
  revalidatePath("/staff/team");
  return {
    ok: true,
    notice: sent
      ? `Invitation sent to ${email}. The link works for 7 days.`
      : `Invitation made. Email isn't set up, so send ${email} this link yourself: ${link}`,
  };
}

export async function changeRole(userId: string, role: StaffRole): Promise<TeamResult> {
  const me = await requireStaff("team");
  if (!ASSIGNABLE.includes(role)) return { ok: false, error: "Choose Instructor or Admin." };
  if (userId === me.id) return { ok: false, error: "You can't change your own role." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("users").update({ role }).eq("id", userId).neq("role", "owner").select("name").maybeSingle();
  if (error || !data) return { ok: false, error: "The role wasn't changed. Try again." };
  await adminClient().from("audit_log").insert({ actor_id: me.id, action: "role_changed", target: userId, meta: { role } });
  revalidatePath("/staff/team");
  return { ok: true, notice: `${data.name} is now ${role === "admin" ? "an Admin" : "an Instructor"}.` };
}

/* Removing a member revokes their account and signs them out everywhere.
   Classes they taught keep their history. */
export async function removeMember(userId: string): Promise<TeamResult> {
  const me = await requireStaff("team");
  if (userId === me.id) return { ok: false, error: "You can't remove yourself." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("users")
    .update({ status: "revoked" })
    .eq("id", userId)
    .neq("role", "owner")
    .select("name")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "They weren't removed. Try again." };
  const db = adminClient();
  await db.rpc("sign_out_devices", { p_user: userId, p_device: null });
  await db.from("audit_log").insert({ actor_id: me.id, action: "staff_removed", target: userId });
  revalidatePath("/staff/team");
  return { ok: true, notice: `${data.name} no longer has staff access and has been signed out.` };
}

export async function cancelInvite(inviteId: string): Promise<TeamResult> {
  await requireStaff("team");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_invites")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", inviteId)
    .is("accepted_at", null)
    .select("email")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "The invitation wasn't cancelled. Try again." };
  revalidatePath("/staff/team");
  return { ok: true, notice: `Invitation to ${data.email} cancelled.` };
}
