"use server";

import { redirect } from "next/navigation";
import { signInDirectory } from "@/lib/mock";

/* Sign-in, one step at a time, on one page (see the architecture doc, "Login
   with a shared password"):

     1. Email. Checked against our own list, whatever the domain.
     2. Password. An enrolled student types the cohort password; staff type
        their own.
     3. Staff only: a 6-digit code sent to their email.

   Any email not on the list, or a revoked account, is refused at step 1.

   Until auth and the data layer are in place, accounts come from mock data and
   no session is created: a successful sign-in just goes to the dashboard. */

export type SignInState =
  | { step: "email"; email?: string; error?: string }
  | { step: "password"; email: string; staff: boolean; error?: string }
  | { step: "code"; email: string; error?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function findAccount(email: string) {
  return signInDirectory.accounts.find((a) => a.email.toLowerCase() === email);
}

export async function signIn(prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();

  // "Use a different email" from a later step.
  if (form.get("intent") === "back") {
    return { step: "email", email };
  }

  if (!EMAIL.test(email)) {
    return { step: "email", email, error: "Enter your email address, like you@example.com." };
  }

  const account = findAccount(email);
  if (!account) {
    return {
      step: "email",
      email,
      error: "We can't find that email. Use the one you enrolled or were invited with.",
    };
  }
  if (!account.active) {
    return {
      step: "email",
      email,
      error: "This account no longer has access. Contact the academy if you think that's wrong.",
    };
  }

  const staff = account.role !== "student";

  switch (prev.step) {
    case "email":
      return { step: "password", email, staff };

    case "password": {
      const password = String(form.get("password") ?? "");
      // TODO(auth): compare against the stored hash in constant time, count
      // failures, and for students enforce the two-device limit.
      const expected = staff ? account.password : signInDirectory.cohortPassword;
      if (!password || password !== expected) {
        return {
          step: "password",
          email,
          staff,
          error: staff
            ? "That password isn't right. Try again."
            : "That isn't your cohort's password. Check the latest email from the academy.",
        };
      }
      if (staff) {
        // TODO(auth): store a short-lived challenge tied to this browser and
        // email the code. The code step must check that challenge, not just
        // trust the email in the form.
        return { step: "code", email };
      }
      break;
    }

    case "code": {
      const code = String(form.get("code") ?? "").replace(/\s/g, "");
      if (!/^\d{6}$/.test(code) || code !== signInDirectory.staffCode) {
        return { step: "code", email, error: "That code isn't right. Check the latest email we sent you." };
      }
      break;
    }
  }

  // TODO(auth): create the session cookie here. Staff go to their own area
  // once it exists.
  redirect("/dashboard");
}
