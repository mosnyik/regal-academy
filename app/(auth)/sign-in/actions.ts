"use server";

import { redirect } from "next/navigation";
import {
  findAccount,
  finishStaffSignIn,
  recordFailure,
  signInStudent,
  startStaffSignIn,
  tooManyFailures,
} from "@/lib/sign-in";

/* Sign-in, one step at a time, on one page:

     1. Email. Checked against the academy's own list, whatever the domain:
        staff, enrolled students, and students who paid on the marketing site.
     2. Password. Students use the one emailed when they enrolled; staff use
        their own.
     3. Staff only: a 6-digit code emailed to them.

   Any email not on the list, or a revoked account, is refused at step 1.
   Too many wrong passwords or codes lock the email for 15 minutes. */

export type SignInState =
  | { step: "email"; email?: string; error?: string }
  | { step: "password"; email: string; staff: boolean; error?: string }
  | { step: "code"; email: string; error?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCKED = "Too many attempts. Wait 15 minutes, then try again.";

export async function signIn(prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();

  // "Use a different email" from a later step.
  if (form.get("intent") === "back") {
    return { step: "email", email };
  }

  if (!EMAIL.test(email)) {
    return { step: "email", email, error: "Enter your email address, like you@example.com." };
  }

  const account = await findAccount(email);
  if (account.kind === "unknown") {
    return {
      step: "email",
      email,
      error: "We can't find that email. Use the one you enrolled or were invited with.",
    };
  }
  if (account.kind === "revoked") {
    return {
      step: "email",
      email,
      error: "This account no longer has access. Contact the academy if you think that's wrong.",
    };
  }

  const staff = account.kind === "staff";
  if (prev.step === "email") return { step: "password", email, staff };
  if (await tooManyFailures(email)) {
    return prev.step === "code" ? { step: "code", email, error: LOCKED } : { step: "password", email, staff, error: LOCKED };
  }

  if (prev.step === "password") {
    const password = String(form.get("password") ?? "");
    if (staff) {
      const started = password ? await startStaffSignIn(email, password) : "wrong-password";
      if (started === "not-sent") {
        return { step: "password", email, staff, error: "We couldn't email your sign-in code. Try again in a few minutes." };
      }
      if (started !== "sent") {
        await recordFailure(email, "password");
        return { step: "password", email, staff, error: "That password isn't right. Try again." };
      }
      return { step: "code", email };
    }

    const result = password ? await signInStudent(email, password) : ({ ok: false, reason: "password" } as const);
    if (!result.ok) {
      if (result.reason === "password") await recordFailure(email, "password");
      const error = {
        password: "That password isn't right. Use the one in your welcome email from the academy.",
        "no-cohort": "Your cohort isn't open on the platform yet. Contact the academy.",
        revoked: "This account no longer has access. Contact the academy if you think that's wrong.",
        error: "Something went wrong signing you in. Try again in a moment.",
      }[result.reason];
      return { step: "password", email, staff, error };
    }
    redirect(result.mustChangePassword ? "/account/password" : "/dashboard");
  }

  // The code step (staff).
  const code = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) {
    return { step: "code", email, error: "Enter the 6-digit code from the email we sent you." };
  }
  const result = await finishStaffSignIn(email, code);
  if (!result.ok) {
    if (result.reason === "expired") {
      return { step: "password", email, staff, error: "That took too long. Enter your password again for a new code." };
    }
    await recordFailure(email, "code");
    return { step: "code", email, error: "That code isn't right. Check the latest email we sent you." };
  }
  redirect("/staff");
}
