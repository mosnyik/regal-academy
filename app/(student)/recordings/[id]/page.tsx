import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClassVideo } from "@/app/(classroom)/ClassVideo";
import { PageHeader } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { cohortSessions, shortDate } from "@/lib/data/classes";
import { classChat } from "@/lib/data/live";
import { muxConfigured, playbackTokens } from "@/lib/mux";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Recording" };

/* One class's recording, once the class has ended and Mux has it ready. It
   plays from Mux with signed tokens and DRM, under the watermark. The
   chat from class sits beside it (the architecture doc). */
export default async function RecordingPage(props: PageProps<"/recordings/[id]">) {
  const { id } = await props.params;
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const session = (await cohortSessions(me.cohort.id)).find((s) => s.id === id);
  if (!session) notFound();

  const supabase = await createClient();
  // Row Level Security returns nothing until the class has ended and its recording is ready.
  const { data: parts } = await supabase
    .from("recordings")
    .select("id, playback_id, duration_seconds")
    .eq("session_id", session.id)
    .eq("status", "ready")
    .not("playback_id", "is", null)
    .order("started_at");

  const header = (
    <PageHeader
      eyebrow={`${session.week ? `Week ${session.week} · ` : ""}${shortDate(session.startsAt, tz)}`}
      title={session.title}
      aside={
        <Link href="/recordings" className="font-medium text-teal-deep hover:text-teal">
          All recordings
        </Link>
      }
    />
  );

  if (!parts?.length || !muxConfigured()) {
    return (
      <>
        {header}
        <p className="mt-10 text-lg text-muted">This recording isn&apos;t available. If the class has just ended, check again in a few minutes.</p>
      </>
    );
  }

  const [videos, chat] = await Promise.all([
    Promise.all(
      parts.map(async (p) => ({
        id: p.id,
        minutes: p.duration_seconds ? Math.round(p.duration_seconds / 60) : null,
        playback: { playbackId: p.playback_id as string, tokens: await playbackTokens(p.playback_id as string, "4h") },
      })),
    ),
    classChat({ sessionId: session.id, viewerId: me.id, instructorIds: session.instructorId ? [session.instructorId] : [], timeZone: tz, all: true }),
  ]);

  return (
    <>
      {header}
      <div className="mt-10 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-8">
          {videos.map((v, i) => (
            <section key={v.id} aria-label={videos.length > 1 ? `Part ${i + 1}` : "Recording"}>
              {videos.length > 1 && (
                <p className="mb-3 text-sm text-muted">
                  Part {i + 1}
                  {v.minutes ? ` · ${v.minutes} minutes` : ""}
                </p>
              )}
              <div className="aspect-video overflow-hidden rounded-xl">
                <ClassVideo playback={v.playback} live={false} title={session.title} viewerId={me.id} />
              </div>
            </section>
          ))}
          <p className="text-sm text-muted">For you only. Please don&apos;t share or record this video.</p>
        </div>

        <section aria-labelledby="chat-title">
          <h2 id="chat-title" className="text-2xl">
            Class chat
          </h2>
          {chat.length === 0 ? (
            <p className="mt-4 text-muted">No messages were sent in this class.</p>
          ) : (
            <ul className="mt-5 max-h-[70vh] space-y-5 overflow-y-auto pr-2">
              {chat.map((m) => (
                <li key={m.id} className="border-b border-line pb-5">
                  <p className="leading-relaxed break-words">{m.body}</p>
                  <p className="mt-1.5 text-sm text-muted">
                    {m.author}
                    {m.role === "instructor" && " · Instructor"} · {m.time}
                    {m.question && <span className="text-teal-deep"> · {m.answered ? "Question, answered" : "Question"}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
