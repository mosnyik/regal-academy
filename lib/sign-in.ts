import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { verifyPassword } from "@/lib/password";

/* The server side of sign-in (app/(auth)/sign-in/actions.ts).

   Students sign in with the email and password the marketing site sent them
   when their payment went through (its enrollments table holds the hash).
   Their academy account is created on first sign-in. Staff sign in with
   their own Supabase Auth password, then a 6-digit code emailed by Supabase
   Auth. Either way the session is a normal Supabase session in cookies. */

/* At most two devices at once (the architecture doc). A third sign-in signs
   out the oldest and alerts the admin. Staff aren't limited, but their
   devices are recorded so they can be signed out. */
export const STUDENT_MAX_DEVICES = 2;
const STAFF_MAX_DEVICES = 10;

const MAX_FAILURES = 8;
const FAILURE_WINDOW_MINUTES = 15;

export type Account =
  | { kind: "staff"; id: string; email: string }
  | { kind: "student"; id: string | null; email: string }
  | { kind: "revoked" }
  | { kind: "unknown" };

/* Who this email belongs to: a staff member, a student (enrolled here, or
   paid on the marketing site and not yet signed in), or nobody. */
export async function findAccount(email: string): Promise<Account> {
  const db = adminClient();
  const { data: user } = await db.from("users").select("id, role, status").eq("email", email).maybeSingle();
  if (user) {
    if (user.status === "revoked") return { kind: "revoked" };
    if (user.role !== "student") return { kind: "staff", id: user.id, email };
    const { data: member } = await db
      .from("cohort_members")
      .select("revoked_at")
      .eq("user_id", user.id)
      .order("enrolled_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (member?.revoked_at) return { kind: "revoked" };
    return { kind: "student", id: user.id, email };
  }
  const application = await paidApplication(email);
  return application ? { kind: "student", id: null, email } : { kind: "unknown" };
}

/* The student's paid row on the marketing site, where their password is. */
async function paidApplication(email: string) {
  const { data } = await adminClient()
    .from("enrollments")
    .select("id, full_name, cohort, password_hash, must_change_password")
    .eq("username", email)
    .not("paid_at", "is", null)
    .not("password_hash", "is", null)
    .order("paid_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as
    | { id: string; full_name: string; cohort: string | null; password_hash: string; must_change_password: boolean }
    | null;
}

/* ---------------------------------------------------------------- Failures */

export async function tooManyFailures(email: string) {
  const since = new Date(Date.now() - FAILURE_WINDOW_MINUTES * 60_000).toISOString();
  const { count } = await adminClient()
    .from("audit_log")
    .select("id", { count: "exact", head: true })
    .eq("action", "sign_in_failed")
    .eq("target", email)
    .gte("created_at", since);
  return (count ?? 0) >= MAX_FAILURES;
}

export async function recordFailure(email: string, step: string) {
  await adminClient().from("audit_log").insert({ action: "sign_in_failed", target: email, meta: { step } });
}

/* ---------------------------------------------------------------- Students */

export type StudentResult =
  | { ok: true; mustChangePassword: boolean }
  | { ok: false; reason: "password" | "no-cohort" | "revoked" | "error" };

export async function signInStudent(email: string, password: string): Promise<StudentResult> {
  const application = await paidApplication(email);
  if (!application || !(await verifyPassword(password, application.password_hash))) {
    return { ok: false, reason: "password" };
  }

  const db = adminClient();
  const { data: cohort } = await db.from("cohorts").select("id").eq("name", application.cohort ?? "").maybeSingle();
  if (!cohort) return { ok: false, reason: "no-cohort" };

  // The account exists from the first sign-in on. createUser fails harmlessly
  // when it already exists; generateLink returns the user either way.
  await db.auth.admin.createUser({ email, email_confirm: true });
  const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link.user) return { ok: false, reason: "error" };
  const userId = link.user.id;

  await db.from("users").upsert(
    { id: userId, email, name: application.full_name || email, role: "student" },
    { onConflict: "id", ignoreDuplicates: true },
  );
  await db
    .from("cohort_members")
    .upsert({ user_id: userId, cohort_id: cohort.id, application_id: application.id }, { onConflict: "user_id,cohort_id", ignoreDuplicates: true });

  const account = await findAccount(email);
  if (account.kind === "revoked") return { ok: false, reason: "revoked" };

  // Exchange the one-time token for a session in this browser's cookies.
  const supabase = await createClient();
  const { data: verified, error: otpError } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: link.properties.hashed_token,
  });
  if (otpError || !verified.session) return { ok: false, reason: "error" };

  await registerDevice(userId, verified.session.access_token, STUDENT_MAX_DEVICES);
  await db.from("audit_log").insert({ actor_id: userId, action: "sign_in", target: userId });
  return { ok: true, mustChangePassword: application.must_change_password };
}

/* ---------------------------------------------------------------- Staff */

/* Checks the staff password without keeping a session, then has Supabase
   email the 6-digit code. */
export async function startStaffSignIn(email: string, password: string): Promise<"sent" | "wrong-password" | "not-sent"> {
  const { url, publishableKey } = supabaseEnv();
  const plain = createPlainClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await plain.auth.signInWithPassword({ email, password });
  if (error || !data.session) return "wrong-password";
  await adminClient().auth.admin.signOut(data.session.access_token);

  const supabase = await createClient();
  const { error: otpError } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (otpError) {
    // Usually the email (SMTP) settings in Supabase, or its sending limit.
    console.error("Staff sign-in code not sent:", otpError.message);
    return "not-sent";
  }
  await setChallenge(email);
  return "sent";
}

export async function finishStaffSignIn(email: string, code: string) {
  if (!(await checkChallenge(email))) return { ok: false as const, reason: "expired" as const };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
  if (error || !data.session || !data.user) return { ok: false as const, reason: "code" as const };
  (await cookies()).delete(CHALLENGE_COOKIE);
  await registerDevice(data.user.id, data.session.access_token, STAFF_MAX_DEVICES);
  await adminClient().from("audit_log").insert({ actor_id: data.user.id, action: "sign_in", target: data.user.id });
  return { ok: true as const };
}

/* The code step only follows a correct password in this browser: a signed,
   short-lived cookie naming the email. */
const CHALLENGE_COOKIE = "regal-sign-in";
const CHALLENGE_MINUTES = 10;

function sign(value: string) {
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  return createHmac("sha256", `sign-in:${key}`).update(value).digest("base64url");
}

async function setChallenge(email: string) {
  const expires = Date.now() + CHALLENGE_MINUTES * 60_000;
  const value = `${expires}.${Buffer.from(email).toString("base64url")}`;
  (await cookies()).set(CHALLENGE_COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/sign-in",
    maxAge: CHALLENGE_MINUTES * 60,
  });
}

async function checkChallenge(email: string) {
  const raw = (await cookies()).get(CHALLENGE_COOKIE)?.value ?? "";
  const [expires, who, mac] = raw.split(".");
  if (!expires || !who || !mac) return false;
  const expected = Buffer.from(sign(`${expires}.${who}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  return Number(expires) > Date.now() && Buffer.from(who, "base64url").toString() === email;
}

/* ---------------------------------------------------------------- Devices */

/* The session_id claim of a Supabase access token. */
export function sessionIdOf(accessToken: string): string {
  const payload = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString());
  return payload.session_id;
}

async function registerDevice(userId: string, accessToken: string, max: number) {
  const { error } = await adminClient().rpc("register_device", {
    p_user: userId,
    p_auth_session: sessionIdOf(accessToken),
    p_label: deviceLabel((await headers()).get("user-agent") ?? ""),
    p_max: max,
  });
  if (error) throw error;
}

/* "Chrome on Windows", from the browser's user agent. */
export function deviceLabel(ua: string) {
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "A browser";
  const os = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "an unknown device";
  return `${browser} on ${os}`;
}
