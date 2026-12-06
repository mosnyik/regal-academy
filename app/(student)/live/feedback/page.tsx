import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/ui";
import { liveClass, student } from "@/lib/mock";
import { FeedbackForm } from "./FeedbackForm";

export const metadata: Metadata = { title: "Class feedback" };

/* Shown when a student leaves a live class (design/13-class-feedback.png).
   Lives under /live so the sidebar keeps "Live class" highlighted. */
export default function ClassFeedbackPage() {
  return (
    // Phones: at least the height between the top bar (73px) and the tab bar
    // (4rem + home indicator), less the page's own padding, so the text boxes
    // stretch to fill it. On a screen too short for everything the page
    // scrolls rather than squashing the fields.
    <div className="flex min-h-[calc(100dvh-73px-7.5rem-env(safe-area-inset-bottom))] flex-col sm:block sm:min-h-0">
      <div className="flex items-baseline justify-between gap-4 sm:mb-3">
        <Eyebrow className="text-sm sm:text-[0.95rem]">
          Class ended · Week {liveClass.week} · {liveClass.instructor}
        </Eyebrow>
        <Link href="/dashboard" className="hidden text-sm text-muted hover:text-ink compact:inline">
          Skip
        </Link>
      </div>
      <h1 className="mt-1.5 text-[1.75rem] leading-tight compact:text-2xl font-semibold tracking-[-0.035em] sm:mt-0 sm:text-4xl md:text-5xl">
        How was tonight&apos;s class?
      </h1>
      <p className="mt-5 hidden max-w-[60ch] leading-relaxed text-muted sm:block">
        {liveClass.title}. It takes under a minute, and {liveClass.instructor} reads every reply.
      </p>
      <FeedbackForm instructor={liveClass.instructor} firstName={student.firstName} />
    </div>
  );
}
