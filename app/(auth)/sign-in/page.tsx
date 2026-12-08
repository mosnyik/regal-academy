import type { Metadata } from "next";
import { AuthSplit } from "../AuthSplit";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

/* Student and staff sign-in (design/01-sign-in.png).

   Test accounts come from the development seed (pnpm db:seed, see
   supabase/README.md): the student is SEED_STUDENT_EMAIL with
   SEED_STUDENT_PASSWORD, and staff use SEED_STAFF_PASSWORD plus the code
   Supabase emails them. */
export default function SignInPage() {
  return (
    <AuthSplit
      eyebrow="Student and staff sign in"
      headline={
        <>
          Live, practical GRC training. <span className="text-teal">Beginner to work-ready</span> in 12 weeks.
        </>
      }
      body="Taught live by working GRC professionals, every Thursday evening."
    >
      <SignInForm />
    </AuthSplit>
  );
}
