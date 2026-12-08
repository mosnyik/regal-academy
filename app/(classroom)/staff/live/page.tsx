import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink, Logo } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { clock, namesOf } from "@/lib/data/classes";
import { classAttendees, classChat, classPulse } from "@/lib/data/live";
import { muxConfigured, playbackTokens } from "@/lib/mux";
import { createClient } from "@/lib/supabase/server";
import { TeachingRoom } from "./TeachingRoom";

export const metadata: Metadata = { title: "Teaching live" };

/* The instructor's live room, full screen like the student classroom.
   /staff/live?session=<id> opens a given class; otherwise the one you teach
   that is live or starts within the next hour. Instructors only open their
   own classes; admins and the owner can open any. */
export default function TeachingPage(props: PageProps<"/staff/live">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Opening the room…</p>}>
      <Room searchParams={props.searchParams} />
    </Suspense>
  );
}

const columns = "id, title, week, starts_at, ends_at, status, started_at, instructor_id, mux_playback_id, cohort:cohorts(time_zone)";

async function Room({ searchParams }: { searchParams: PageProps<"/staff/live">["searchParams"] }) {
  const me = await requireStaff("teach");
  const { session: requested } = await searchParams;
  const supabase = await createClient();
  const now = new Date();

  let query = supabase.from("sessions").select(columns).in("status", ["scheduled", "live"]);
  if (typeof requested === "string" && /^[0-9a-f-]{36}$/i.test(requested)) {
    query = query.eq("id", requested);
  } else {
    query = query
      .lte("starts_at", new Date(now.getTime() + 60 * 60_000).toISOString())
      .gte("ends_at", now.toISOString())
      .order("starts_at");
  }
  if (me.role === "instructor") query = query.eq("instructor_id", me.id);
  const { data } = await query.limit(1).maybeSingle();

  if (!data) {
    return (
      <div className="flex min-h-dvh flex-col bg-white text-ink">
        <header className="border-b border-line px-4 py-4 lg:px-12 lg:py-6">
          <Logo className="w-[140px] lg:w-[166px]" />
        </header>
        <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-6 py-12">
          <h1 className="text-4xl md:text-5xl">No class to teach right now</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            The room opens for a class you teach from an hour before it starts. Open any class from the Classes page.
          </p>
          <ButtonLink href="/staff/classes" arrow className="mt-9 self-start">
            Go to classes
          </ButtonLink>
        </main>
      </div>
    );
  }

  const timeZone = (data.cohort as unknown as { time_zone: string } | null)?.time_zone ?? "America/New_York";
  const instructorIds = [data.instructor_id, me.id].filter((id): id is string => Boolean(id));
  const [chat, people, pulse, names, playback] = await Promise.all([
    classChat({ sessionId: data.id, viewerId: me.id, instructorIds, timeZone }),
    classAttendees(data.id),
    classPulse(data.id),
    namesOf([data.instructor_id]),
    data.status === "live" && data.mux_playback_id && muxConfigured()
      ? playbackTokens(data.mux_playback_id).then((tokens) => ({ playbackId: data.mux_playback_id as string, tokens }))
      : Promise.resolve(null),
  ]);

  const startsAt = new Date(data.starts_at);
  const started = data.started_at ? new Date(data.started_at) : startsAt;
  return (
    <TeachingRoom
      session={{
        id: data.id,
        title: data.title,
        week: data.week,
        instructor: names.get(data.instructor_id ?? "") ?? me.name,
        elapsedSeconds: Math.max(0, Math.round((now.getTime() - started.getTime()) / 1000)),
        timeZone,
        status: data.status === "live" ? "live" : "scheduled",
        startsAtLabel: `at ${clock(startsAt, timeZone)}`,
      }}
      instructor={{ id: me.id, name: me.name }}
      initialChat={chat}
      initialPeople={people}
      initialPulse={pulse}
      initialPlayback={playback}
    />
  );
}
