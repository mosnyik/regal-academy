import type { Metadata } from "next";
import { Logo } from "@/components/ui";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

/* Student and staff sign-in (design/01-sign-in.png). The mockup's serif and
   italic headline follow the brief instead: Plus Jakarta Sans, with the
   emphasis in mint. On phones the teal panel is dropped and the logo sits
   above the form.

   The page fits one screen: the panel's type and spacing scale with the
   screen's height (vh), so a short laptop screen doesn't scroll.

   Test accounts (development only, from signInDirectory in lib/mock.ts):

     Email                         Role         Password             Code
     tolu.adeyemi@mail.com         student      spring-cohort-dev    -
     coach.debbie@example.com      instructor   staff-password-dev   246810
     former.student@example.com    revoked      (refused at email)   -

   Remove this once real accounts and auth are in place. */
export default function SignInPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col bg-ink px-12 py-[clamp(1.75rem,6vh,4rem)] text-white lg:flex xl:px-[100px]">
        <Logo tone="on-dark" className="w-[clamp(160px,22vh,212px)]" />

        <div className="my-auto max-w-[620px] py-[clamp(1.5rem,5vh,4rem)]">
          <p className="text-on-dark-2">Student and staff sign in</p>
          <p className="mt-[clamp(1rem,3vh,2rem)] font-display text-[clamp(2.25rem,min(6.4vh,4.4vw),3.75rem)] leading-[1.12] font-semibold tracking-[-0.035em]">
            Live, practical GRC training. <span className="text-mint">Beginner to work-ready</span> in 12 weeks.
          </p>
          <div className="mt-[clamp(1.25rem,4.5vh,3rem)] h-px w-20 bg-line-dark" aria-hidden="true" />
          <p className="mt-[clamp(1.25rem,4.5vh,3rem)] max-w-[46ch] text-lg leading-relaxed text-on-dark">
            Taught live by working GRC professionals, every Thursday evening.
          </p>
        </div>

        <p className="text-on-dark-2">© Regal Cyber Academy</p>
      </aside>

      <main className="flex flex-col px-6 py-8 sm:px-12 lg:justify-center lg:py-14">
        <Logo className="w-[150px] sm:w-[170px] lg:hidden" />
        <div className="mx-auto w-full max-w-[560px] pt-[clamp(2rem,8vh,4rem)] pb-8 lg:py-0">
          <SignInForm />
        </div>
      </main>
    </div>
  );
}
