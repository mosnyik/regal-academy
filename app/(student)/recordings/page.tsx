import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/Icons";
import { Card, FeaturePanel, PageHeader, SectionHeader } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { cohortSessions, format, isOver, sameDay, shortDate } from "@/lib/data/classes";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Recordings" };

/* Every class is recorded. Recordings stay private for the length of the
   cohort and open here once an admin releases them after it ends (the
   architecture doc). Until then students see each class's state only. */
export default async function RecordingsPage() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const now = new Date();
  const supabase = await createClient();
  const [sessions, { data: published }] = await Promise.all([
    cohortSessions(me.cohort.id),
    // Row Level Security returns only ready recordings of a released cohort.
    supabase.from("recordings").select("session_id").eq("status", "ready"),
  ]);
  const watchable = new Set((published ?? []).map((r) => r.session_id as string));
  const released = Boolean(me.cohort.recordingsReleasedAt);
  const recorded = sessions.filter((s) => isOver(s, now)).length;
  const lastClass = sessions.at(-1);
  const opensOn = lastClass ? format(lastClass.endsAt, tz, { day: "numeric", month: "long" }) : null;

  return (
    <>
      <PageHeader eyebrow={me.cohort.name} title="Recordings" />

      <FeaturePanel className="mt-12 flex flex-col gap-6 px-8 py-10 sm:flex-row sm:items-center sm:gap-10 md:px-16 md:py-16">
        <span
          aria-hidden="true"
          className="inline-flex size-20 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white text-teal-deep"
        >
          {released ? Icons.play : Icons.lock}
        </span>
        <div>
          <h2 className="text-3xl md:text-[2.5rem]">
            {released ? "Your recordings are open." : opensOn ? `Recordings open after ${opensOn}.` : "Recordings open after graduation."}
          </h2>
          <p className="mt-4 text-muted">
            {released
              ? "Watch any class again. Recordings are for you only: please don't share them."
              : `Every class is being recorded. You'll get all ${sessions.length} here after graduation.`}
          </p>
        </div>
      </FeaturePanel>

      <section className="mt-16">
        <SectionHeader
          title={`All ${sessions.length} sessions`}
          action={<p className="text-sm text-muted">{recorded} recorded so far</p>}
        />
        <ul className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s) => {
            const over = isOver(s, now);
            const canWatch = watchable.has(s.id);
            const state = canWatch
              ? { label: "Watch", tone: "text-teal-deep" }
              : s.status === "live"
                ? { label: "Recording now", tone: "text-teal-deep" }
                : over
                  ? { label: released ? "Being prepared" : "Recorded, locked", tone: "text-muted" }
                  : sameDay(s.startsAt, now, tz)
                    ? { label: "Recording today", tone: "text-teal-deep" }
                    : { label: "Not yet held", tone: "text-muted" };
            const body = (
              <Card className={"h-full px-7 py-7 " + (canWatch ? "transition-colors hover:border-teal" : "")}>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-display text-2xl">
                    <span className="sr-only">Week </span>
                    {String(s.week).padStart(2, "0")}
                  </p>
                  <p className={`flex items-center gap-1.5 text-sm ${state.tone}`}>
                    {canWatch && Icons.play}
                    {state.label}
                  </p>
                </div>
                <h3 className="mt-4 text-lg">{s.title}</h3>
                <p className="mt-3 text-muted">{shortDate(s.startsAt, tz)}</p>
              </Card>
            );
            return (
              <li key={s.id}>
                {canWatch ? (
                  <Link href={`/recordings/${s.id}`} className="block h-full rounded-xl">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
