"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { deliverWelcome, welcomeConfigured } from "@/lib/welcome-email";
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
  const { data } = await supabase.from("cohorts").select("id, name, starts_on").eq("id", id).single();
  return data as { id: string; name: string; starts_on: string } | null;
}

async function enabled(name: string) {
  const { data, error } = await adminClient().from("welcome_email_controls")
    .select("enabled").eq("cohort", name).maybeSingle();
  return !error && data?.enabled === true;
}

export async function setWelcomeEmails(cohortId: string, on: boolean): Promise<ActionResult> {
  const me = await requireStaff("students");
  const cohort = await cohortById(cohortId);
  if (!cohort || typeof on !== "boolean") return { ok: false, error: "Invalid cohort or setting." };
  if (on && !welcomeConfigured()) {
    return { ok: false, error: "Check RESEND_API_KEY, MAIL_FROM, APP_URL (HTTPS) and MAIL_DRY_RUN before enabling emails." };
  }
  const db = adminClient();
  if (on) {
    const check = await db.from("enrollments").select("balance_due, second_payment_on, login_claim_id").limit(0);
    if (check.error) return { ok: false, error: "Check the payment and welcome email migrations before enabling delivery." };
  }
  const { error } = await db.from("welcome_email_controls").upsert({
    cohort: cohort.name, enabled: on, updated_at: new Date().toISOString(),
  }, { onConflict: "cohort" });
  if (error) return { ok: false, error: "Could not save the welcome email setting. Check the migration." };
  await db.from("audit_log").insert({ actor_id: me.id, action: "welcome_emails_changed", target: cohort.id, meta: { enabled: on } });
  revalidatePath("/staff/students");
  return { ok: true, notice: on ? "Welcome emails enabled." : "Welcome emails paused." };
}

// A bounded batch keeps each server action short. The database checks the switch
// again for every claim and rejects cross-cohort, signed-in or already sent rows.
export async function releaseLogins(cohortId: string, ids: string[], resend = false): Promise<ActionResult> {
  const me = await requireStaff("students");
  const cohort = await cohortById(cohortId);
  if (!cohort || !Array.isArray(ids) || !ids.length || ids.length > 4 || (resend && ids.length !== 1)) {
    return { ok: false, error: "Invalid welcome email request." };
  }
  if (!welcomeConfigured() || !(await enabled(cohort.name))) {
    return { ok: false, error: "Welcome emails are paused or email delivery is unavailable." };
  }
  const totals = { sent: 0, failed: 0, skipped: 0 };
  for (const id of new Set(ids)) {
    try {
      const result = await deliverWelcome(cohort, id, generatePassword(), resend);
      totals[result]++;
    } catch {
      return { ok: false, error: "Could not verify delivery. Check the provider and refresh before retrying." };
    }
    if (ids.length > 1) await new Promise(resolve => setTimeout(resolve, 550));
  }
  await adminClient().from("audit_log").insert({
    actor_id: me.id, action: "welcome_emails_processed", target: cohort.id, meta: totals,
  });
  revalidatePath("/staff/students");
  return { ok: true, notice: `${totals.sent} sent, ${totals.failed} failed, ${totals.skipped} skipped.` };
}

export async function addStudents(cohortId: string, people: { name: string; email: string }[]): Promise<ActionResult> {
  const me = await requireStaff("students");
  const cohort = await cohortById(cohortId);
  if (!cohort) return { ok: false, error: "That cohort no longer exists." };

  const clean = people.map((p) => ({ name: p.name.trim(), email: p.email.trim().toLowerCase() }));
  if (clean.some((p) => !p.name || !EMAIL.test(p.email))) return { ok: false, error: "Every student needs a name and a valid email." };

  const db = adminClient();
  const emails = clean.map((p) => p.email);
  const { data: existing, error: lookupError } = await db
    .from("enrollments")
    .select("username")
    .eq("cohort", cohort.name)
    .not("paid_at", "is", null)
    .in("username", emails);
  if (lookupError) return { ok: false, error: "Could not check existing enrollments." };
  const taken = new Set((existing ?? []).map((r) => r.username as string));
  const fresh = clean.filter((p) => !taken.has(p.email));
  if (fresh.length === 0) return { ok: false, error: "Everyone in that list is already in this cohort." };

  const added: string[] = [];
  for (const p of fresh) {
    const password = generatePassword();
    const { data: created, error } = await db.from("enrollments").insert({
      full_name: p.name,
      email: p.email,
      username: p.email,
      cohort: cohort.name,
      payment_status: "added-by-staff",
      paid_at: new Date().toISOString(),
      password_hash: await hashPassword(password),
      must_change_password: true,
    }).select("id").single();
    if (error) return { ok: false, error: `Couldn't add ${p.email}. ${fresh.length > 1 ? "Students before it were added." : ""}` };
    added.push(created.id);
  }
  await db.from("audit_log").insert({ actor_id: me.id, action: "students_added", target: cohort.id, meta: { emails: fresh.map((p) => p.email) } });

  revalidatePath("/staff/students");
  const skipped = clean.length - fresh.length;
  const summary = `Added ${fresh.length}. Skipped ${skipped}.`;
  return { ok: true, notice: summary, releaseIds: await enabled(cohort.name) ? added : [] };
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
