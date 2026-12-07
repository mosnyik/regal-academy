import type { Metadata } from "next";
import { AuthSplit } from "../AuthSplit";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

/* Student and staff sign-in (design/01-sign-in.png).

   Test accounts (development only, from signInDirectory in lib/mock.ts):

     Email                         Role         Password             Code
     tolu.adeyemi@mail.com         student      spring-cohort-dev    -
     coach.debbie@example.com      instructor   staff-password-dev   246810
     former.student@example.com    revoked      (refused at email)   -

   Remove this once real accounts and auth are in place. */
export default function SignInPage() {
  return (
    <AuthSplit
      eyebrow="Student and staff sign in"
      headline={
        <>
          Live, practical GRC training. <span className="text-mint">Beginner to work-ready</span> in 12 weeks.
        </>
      }
      body="Taught live by working GRC professionals, every Thursday evening."
    >
      <SignInForm />
    </AuthSplit>
  );
}
