import type { ReactNode } from "react";
import { Logo } from "@/components/ui";

/* The split layout of the sign-in and staff invite pages
   (design/01-sign-in.png, design/12-staff-invite.png): a headline panel on
   the left, the form on the right. The mockups' deep teal panel is a light
   grey one here, to keep the app mostly white like regalcyberacademy.com.
   Their serif and italic headlines follow the brief instead: Plus Jakarta
   Sans, with the emphasis in teal. On phones the panel is dropped and the logo sits above
   the form.

   The page fits one screen: the panel's type and spacing scale with the
   screen's height (vh), so a short laptop screen doesn't scroll. */
export function AuthSplit({
  eyebrow,
  headline,
  body,
  children,
}: {
  eyebrow: string;
  headline: ReactNode;
  body: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col border-r border-line bg-surface px-12 py-[clamp(1.75rem,6vh,4rem)] text-ink lg:flex xl:px-[100px]">
        <Logo className="w-[clamp(160px,22vh,212px)]" />

        <div className="my-auto max-w-[620px] py-[clamp(1.5rem,5vh,4rem)]">
          <p className="font-medium text-teal-deep">{eyebrow}</p>
          <p className="mt-[clamp(1rem,3vh,2rem)] font-display text-[clamp(2.25rem,min(6.4vh,4.4vw),3.75rem)] leading-[1.12] font-semibold tracking-[-0.035em]">
            {headline}
          </p>
          <div className="mt-[clamp(1.25rem,4.5vh,3rem)] h-px w-20 bg-line-strong" aria-hidden="true" />
          <p className="mt-[clamp(1.25rem,4.5vh,3rem)] max-w-[46ch] text-lg leading-relaxed text-muted">{body}</p>
        </div>

        <p className="text-muted">© Regal Cyber Academy</p>
      </aside>

      <main className="flex flex-col px-6 py-8 sm:px-12 lg:justify-center lg:py-14">
        <Logo className="w-[150px] sm:w-[170px] lg:hidden" />
        <div className="mx-auto w-full max-w-[560px] pt-[clamp(2rem,8vh,4rem)] pb-8 lg:py-0">{children}</div>
      </main>
    </div>
  );
}
