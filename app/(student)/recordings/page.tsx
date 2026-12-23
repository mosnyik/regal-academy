import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/Icons";
import { Card, FeaturePanel, PageHeader, SectionHeader } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { cohortSessions, isOver, sameDay, shortDate } from "@/lib/data/classes";
import { attendedSessionIds } from "@/lib/data/student";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Recordings" };

const DAY = 24 * 60 * 60 * 1000;

/* Every class is recorded, and its recording opens here for the whole cohort
   once it has ended and Mux has the video ready, so anyone who missed it can
   catch up. Classes this student missed are marked. */
export default async function RecordingsPage() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const now = new Date();
  const supabase = await createClient();
  const [sessions, { data: published }, attended] = await Promise.all([
    cohortSessions(me.cohort.id),
    // Row Level Security returns only ready recordings of this cohort's ended classes.
    supabase.from("recordings").select("session_id").eq("status", "ready"),
    attendedSessionIds(me.id),
  ]);
  const watchable = new Set((published ?? []).map((r) => r.session_id as string));
  const missed = sessions.filter((s) => watchable.has(s.id) && !attended.has(s.id)).length;
  const open = sessions.filter((s) => watchable.has(s.id)).length;

  return (
    <>
      <PageHeader eyebrow={me.cohort.name} title="Recordings" />

      <FeaturePanel className="mt-12 flex flex-col gap-6 px-8 py-10 sm:flex-row sm:items-center sm:gap-10 md:px-16 md:py-16">
        <span
          aria-hidden="true"
          className="inline-flex size-20 shrink-0 items-center justify-center rounded-full border border-line-strong bg-white text-teal-deep"
        >
          {Icons.play}
        </span>
        <div>
          <h2 className="text-3xl md:text-[2.5rem]">
            {missed > 0
              ? `You missed ${missed} ${missed === 1 ? "class" : "classes"}. Catch up here.`
              : open > 0
                ? "Watch any class again."
                : "Each class opens here after it ends."}
          </h2>
          <p className="mt-4 text-muted">
            Recordings are usually ready within minutes of class ending. They&apos;re for you only: please don&apos;t share them.
          </p>
        </div>
      </FeaturePanel>

      <section className="mt-16">
        <SectionHeader
          title={`All ${sessions.length} sessions`}
          action={<p className="text-sm text-muted">{open} ready to watch</p>}
        />
        <ul className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s) => {
            const over = isOver(s, now);
            const canWatch = watchable.has(s.id);
            const state = canWatch
              ? { label: attended.has(s.id) ? "Watch" : "Missed · Watch", tone: "text-teal-deep" }
              : s.status === "live"
                ? { label: "Recording now", tone: "text-teal-deep" }
                : over
                  ? { label: now.getTime() - (s.endedAt ?? s.endsAt).getTime() < DAY ? "Being prepared" : "No recording", tone: "text-muted" }
                  : sameDay(s.startsAt, now, tz)
                    ? { label: "Recording today", tone: "text-teal-deep" }
                    : { label: "Not yet held", tone: "text-muted" };
            const body = (
              <Card className={"h-full px-7 py-7 " + (canWatch ? "transition-colors hover:border-teal" : "")}>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-display text-2xl">
                    {s.week ? (
                      <>
                        <span className="sr-only">Week </span>
                        {String(s.week).padStart(2, "0")}
                      </>
                    ) : (
                      "Extra"
                    )}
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
