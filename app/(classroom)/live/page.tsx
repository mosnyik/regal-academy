import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink, Logo } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { clock, cohortSessions, format, joinableSession, nextSession } from "@/lib/data/classes";
import { classChat } from "@/lib/data/live";
import { muxConfigured, playbackTokens } from "@/lib/mux";
import { createClient } from "@/lib/supabase/server";
import { LiveClassroom } from "./LiveClassroom";

export const metadata: Metadata = { title: "Live class" };

/* Full-screen classroom, outside the student sidebar layout. Opens from 10
   minutes before class; opening it counts as attending. */
export default function LivePage() {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Opening the classroom…</p>}>
      <Classroom />
    </Suspense>
  );
}

async function Classroom() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const now = new Date();
  const sessions = await cohortSessions(me.cohort.id);
  const session = joinableSession(sessions, now);

  if (!session) {
    const next = nextSession(sessions, now);
    return (
      <div className="flex min-h-dvh flex-col bg-white text-ink">
        <header className="border-b border-line px-4 py-4 lg:px-12 lg:py-6">
          <Logo className="w-[140px] lg:w-[166px]" />
        </header>
        <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-6 py-12">
          <h1 className="text-4xl md:text-5xl">No class right now</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            {next
              ? `Next: ${next.title}, ${format(next.startsAt, tz, { weekday: "long", day: "numeric", month: "long" })} at ${clock(next.startsAt, tz)}. The classroom opens 10 minutes before.`
              : "There are no more classes scheduled for your cohort."}
          </p>
          <ButtonLink href="/dashboard" arrow className="mt-9 self-start">
            Back to dashboard
          </ButtonLink>
        </main>
      </div>
    );
  }

  const supabase = await createClient();
  // Opening the class counts as attending. Already there: keep the row.
  await supabase
    .from("attendance")
    .upsert({ session_id: session.id, user_id: me.id }, { onConflict: "session_id,user_id", ignoreDuplicates: true });

  const [chat, { data: mine }, playback] = await Promise.all([
    classChat({
      sessionId: session.id,
      viewerId: me.id,
      instructorIds: session.instructorId ? [session.instructorId] : [],
      timeZone: tz,
    }),
    supabase.from("attendance").select("hand_raised_at").eq("session_id", session.id).eq("user_id", me.id).maybeSingle(),
    session.status === "live" && session.playbackId && muxConfigured()
      ? playbackTokens(session.playbackId).then((tokens) => ({ playbackId: session.playbackId!, tokens }))
      : Promise.resolve(null),
  ]);

  const started = session.startedAt ?? session.startsAt;
  return (
    <LiveClassroom
      session={{
        id: session.id,
        title: session.title,
        week: session.week,
        instructor: session.instructor ?? "Your instructor",
        instructorId: session.instructorId,
        elapsedSeconds: Math.max(0, Math.round((now.getTime() - started.getTime()) / 1000)),
        timeZone: tz,
        status: session.status === "live" ? "live" : "scheduled",
        startsAtLabel: `at ${clock(session.startsAt, tz)}`,
      }}
      initialChat={chat}
      initialPlayback={playback}
      initialHandRaised={Boolean(mine?.hand_raised_at)}
      viewer={{ id: me.id, name: me.name }}
    />
  );
}
