"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { appUrl, sendMail } from "@/lib/mail";
import { hashPassword } from "@/lib/password";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./types";

/* Student management for admins and the owner (the "students" permission).
   Every action checks the role first, then writes as the signed-in admin
   where Row Level Security allows it, and with the secret key only for what
   it can't: the marketing site's enrollments (where student passwords
   live) and signing devices out. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The marketing site's alphabet: no look-alike characters.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function generatePassword(length = 12) {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

async function cohortById(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("cohorts").select("id, name").eq("id", id).single();
  return data as { id: string; name: string } | null;
}

/* Emails a login. Without email set up, returns the text to show the admin. */
async function sendLogin(to: { name: string; email: string }, cohortName: string, password: string) {
  const text = `Hi ${to.name.split(/\s+/)[0]},

You have a place in the ${cohortName} at Regal Cyber Academy. Sign in to the academy here:
${appUrl()}/sign-in

Email: ${to.email}
Password: ${password}

You'll be asked to choose your own password the first time you sign in.

Regal Cyber Academy`;
  const sent = await sendMail({ to: to.email, subject: `Your Regal Cyber Academy login (${cohortName})`, text });
  return sent ? null : `${to.email}: ${password}`;
}

/* Adds students to a cohort, each with a login like the one the marketing
   site creates after payment (a row in its enrollments table, marked as added
   by staff), and emails it. */
export async function addStudents(cohortId: string, people: { name: string; email: string }[]): Promise<ActionResult> {
  const me = await requireStaff("students");
  const cohort = await cohortById(cohortId);
  if (!cohort) return { ok: false, error: "That cohort no longer exists." };

  const clean = people.map((p) => ({ name: p.name.trim(), email: p.email.trim().toLowerCase() }));
  if (clean.some((p) => !p.name || !EMAIL.test(p.email))) return { ok: false, error: "Every student needs a name and a valid email." };

  const db = adminClient();
  const emails = clean.map((p) => p.email);
  const { data: existing } = await db
    .from("enrollments")
    .select("username")
    .eq("cohort", cohort.name)
    .not("paid_at", "is", null)
    .in("username", emails);
  const taken = new Set((existing ?? []).map((r) => r.username as string));
  const fresh = clean.filter((p) => !taken.has(p.email));
  if (fresh.length === 0) return { ok: false, error: "Everyone in that list is already in this cohort." };

  const unsent: string[] = [];
  for (const p of fresh) {
    const password = generatePassword();
    const { error } = await db.from("enrollments").insert({
      full_name: p.name,
      email: p.email,
      username: p.email,
      cohort: cohort.name,
      payment_status: "added-by-staff",
      paid_at: new Date().toISOString(),
      password_hash: hashPassword(password),
      must_change_password: true,
      login_sent_at: new Date().toISOString(),
    });
    if (error) return { ok: false, error: `Couldn't add ${p.email}. ${fresh.length > 1 ? "Students before it were added." : ""}` };
    const shown = await sendLogin(p, cohort.name, password);
    if (shown) unsent.push(shown);
  }
  await db.from("audit_log").insert({ actor_id: me.id, action: "students_added", target: cohort.id, meta: { emails: fresh.map((p) => p.email) } });

  revalidatePath("/staff/students");
  const skipped = clean.length - fresh.length;
  const summary = `Added ${fresh.length} ${fresh.length === 1 ? "student" : "students"}${skipped ? ` (${skipped} already in the cohort)` : ""}.`;
  return {
    ok: true,
    notice: unsent.length
      ? `${summary} Email isn't set up, so send these logins yourself: ${unsent.join("; ")}`
      : `${summary} Their logins have been emailed.`,
  };
}

/* A new password for a student who hasn't signed in (only its hash is
   stored, so the old one can't be resent). */
export async function resendLogins(cohortId: string, applicationIds: string[]): Promise<ActionResult> {
  const me = await requireStaff("students");
  const cohort = await cohortById(cohortId);
  if (!cohort) return { ok: false, error: "That cohort no longer exists." };
  const db = adminClient();
  const { data: rows } = await db
    .from("enrollments")
    .select("id, full_name, username")
    .eq("cohort", cohort.name)
    .in("id", applicationIds);
  const unsent: string[] = [];
  for (const r of rows ?? []) {
    const password = generatePassword();
    await db
      .from("enrollments")
      .update({ password_hash: hashPassword(password), must_change_password: true, login_sent_at: new Date().toISOString() })
      .eq("id", r.id);
    const shown = await sendLogin({ name: r.full_name, email: r.username }, cohort.name, password);
    if (shown) unsent.push(shown);
  }
  await db.from("audit_log").insert({ actor_id: me.id, action: "logins_resent", target: cohort.id, meta: { count: rows?.length ?? 0 } });
  const n = rows?.length ?? 0;
  return {
    ok: true,
    notice: unsent.length
      ? `New logins made for ${n}. Email isn't set up, so send them yourself: ${unsent.join("; ")}`
      : `New logins sent to ${n} ${n === 1 ? "student" : "students"}.`,
  };
}

export async function signOutDevice(userId: string, deviceId: string): Promise<ActionResult> {
  const me = await requireStaff("students");
  const db = adminClient();
  const { error } = await db.rpc("sign_out_devices", { p_user: userId, p_device: deviceId });
  if (error) return { ok: false, error: "That device wasn't signed out. Try again." };
  await db.from("audit_log").insert({ actor_id: me.id, action: "device_signed_out", target: userId, meta: { device: deviceId } });
  revalidatePath("/staff/students");
  return { ok: true, notice: "Device signed out." };
}

/* Revoked students are signed out of every device at once and can't sign in
   until restored. */
export async function revokeStudent(cohortId: string, userId: string): Promise<ActionResult> {
  const me = await requireStaff("students");
  const supabase = await createClient();
  const { error } = await supabase
    .from("cohort_members")
    .update({ revoked_at: new Date().toISOString() })
    .eq("cohort_id", cohortId)
    .eq("user_id", userId);
  if (error) return { ok: false, error: "Access wasn't revoked. Try again." };
  const db = adminClient();
  await db.rpc("sign_out_devices", { p_user: userId, p_device: null });
  await db.from("audit_log").insert({ actor_id: me.id, action: "student_revoked", target: userId, meta: { cohort: cohortId } });
  revalidatePath("/staff/students");
  return { ok: true, notice: "Access revoked. They've been signed out of every device." };
}

export async function restoreStudent(cohortId: string, userId: string): Promise<ActionResult> {
  const me = await requireStaff("students");
  const supabase = await createClient();
  const { error } = await supabase
    .from("cohort_members")
    .update({ revoked_at: null })
    .eq("cohort_id", cohortId)
    .eq("user_id", userId);
  if (error) return { ok: false, error: "Access wasn't restored. Try again." };
  await adminClient().from("audit_log").insert({ actor_id: me.id, action: "student_restored", target: userId, meta: { cohort: cohortId } });
  revalidatePath("/staff/students");
  return { ok: true, notice: "Access restored. They can sign in with their own password again." };
}
