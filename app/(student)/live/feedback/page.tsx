import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, Eyebrow } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { cohortSessions, sameDay } from "@/lib/data/classes";
import { createClient } from "@/lib/supabase/server";
import { FeedbackForm } from "./FeedbackForm";

export const metadata: Metadata = { title: "Class feedback" };

/* Shown when a student leaves a live class (design/13-class-feedback.png).
   Lives under /live so the sidebar keeps "Live class" highlighted. It asks
   about the latest class that has started. */
export default async function ClassFeedbackPage() {
  const me = await requireStudent();
  const now = new Date();
  const sessions = await cohortSessions(me.cohort.id);
  const session = sessions.filter((s) => s.status === "live" || s.startsAt <= now).at(-1);
  const firstName = me.name.split(/\s+/)[0];

  if (!session) {
    return (
      <>
        <Eyebrow className="mb-3">{me.cohort.name}</Eyebrow>
        <h1 className="text-4xl md:text-5xl">No class to review yet</h1>
        <p className="mt-5 text-muted">You can send feedback here after your first live class.</p>
        <ButtonLink href="/dashboard" className="mt-8" arrow>
          Back to dashboard
        </ButtonLink>
      </>
    );
  }

  const supabase = await createClient();
  const { data: sent } = await supabase
    .from("feedback_receipts")
    .select("session_id")
    .eq("session_id", session.id)
    .eq("user_id", me.id)
    .maybeSingle();
  const instructor = session.instructor ?? "Your instructor";
  const when = sameDay(session.startsAt, now, me.cohort.timeZone) ? "tonight's" : "the last";

  return (
    // Phones: at least the height between the top bar (73px) and the tab bar
    // (4rem + home indicator), less the page's own padding, so the text boxes
    // stretch to fill it. On a screen too short for everything the page
    // scrolls rather than squashing the fields.
    <div className="flex min-h-[calc(100dvh-73px-7.5rem-env(safe-area-inset-bottom))] flex-col sm:block sm:min-h-0">
      <div className="flex items-baseline justify-between gap-4 sm:mb-3">
        <Eyebrow className="text-sm sm:text-[0.95rem]">
          Class ended · Week {session.week} · {instructor}
        </Eyebrow>
        <Link href="/dashboard" className="hidden text-sm text-muted hover:text-ink compact:inline">
          Skip
        </Link>
      </div>
      <h1 className="mt-1.5 text-[1.75rem] compact:text-2xl sm:mt-0 sm:text-4xl md:text-5xl">How was {when} class?</h1>
      <p className="mt-5 hidden max-w-[60ch] leading-relaxed text-muted sm:block">
        {session.title}. It takes under a minute, and {instructor} reads every reply.
      </p>
      {sent ? (
        <div role="status" className="mt-12 max-w-[640px] rounded-xl bg-surface px-7 py-8 sm:px-10 sm:py-10">
          <h2 className="text-2xl">You&apos;ve already sent feedback on this class.</h2>
          <p className="mt-3 text-muted">Thank you, {firstName}.</p>
          <ButtonLink href="/dashboard" className="mt-7" arrow>
            Back to dashboard
          </ButtonLink>
        </div>
      ) : (
        <FeedbackForm sessionId={session.id} instructor={instructor} firstName={firstName} />
      )}
    </div>
  );
}
