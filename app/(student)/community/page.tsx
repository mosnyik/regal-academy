import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { format } from "@/lib/data/classes";
import { createClient } from "@/lib/supabase/server";
import { CommunityFeed } from "./CommunityFeed";
import type { Post, PostCategory } from "./types";

export const metadata: Metadata = { title: "Community" };

const HOUSE_RULES = "Be kind, keep it about the course and careers, and don't post class slides or recordings.";

export default async function CommunityPage() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const now = new Date();
  const supabase = await createClient();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 3600_000).toISOString();

  const [{ data: rows }, { count: members }, { data: events }] = await Promise.all([
    supabase
      .from("posts")
      .select("id, author_id, category, body, pinned, created_at, post_likes(user_id), post_replies(count)")
      .eq("cohort_id", me.cohort.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("cohort_members")
      .select("user_id", { count: "exact", head: true })
      .eq("cohort_id", me.cohort.id)
      .is("revoked_at", null),
    supabase
      .from("community_events")
      .select("id, title, starts_at, note")
      .eq("cohort_id", me.cohort.id)
      .gte("starts_at", now.toISOString())
      .lte("starts_at", weekAhead)
      .order("starts_at"),
  ]);

  const authorIds = [...new Set((rows ?? []).map((r) => r.author_id as string))];
  const { data: people } = authorIds.length
    ? await supabase.from("people").select("id, name, role").in("id", authorIds)
    : { data: [] };
  const byId = new Map((people ?? []).map((p) => [p.id as string, p]));

  const posts: Post[] = (rows ?? []).map((r) => {
    const author = byId.get(r.author_id);
    const likes = (r.post_likes ?? []) as { user_id: string }[];
    const replies = (r.post_replies as unknown as { count: number }[] | null)?.[0]?.count ?? 0;
    return {
      id: r.id,
      author: author?.name ?? "A classmate",
      role: author && author.role !== "student" ? "Coach" : undefined,
      category: r.category as PostCategory,
      when: ago(new Date(r.created_at), now, tz),
      body: r.body,
      likes: likes.length,
      likedByMe: likes.some((l) => l.user_id === me.id),
      replies,
      pinned: r.pinned,
    };
  });

  return (
    <>
      <PageHeader eyebrow={`${me.cohort.name} · ${members ?? 0} members`} title="Community" />

      <CommunityFeed
        initialPosts={posts}
        viewerName={me.name}
        aside={
          <aside className="space-y-6">
            <Card className="px-6 py-7 sm:px-8 sm:py-8">
              <h2 className="text-2xl">This week</h2>
              {(events ?? []).length === 0 ? (
                <p className="mt-6 text-muted">Nothing planned yet.</p>
              ) : (
                <ul className="mt-6 space-y-6">
                  {(events ?? []).map((item) => (
                    <li key={item.id}>
                      <p className="font-medium">{item.title}</p>
                      <p className="mt-1 text-muted">
                        {format(new Date(item.starts_at), tz, { weekday: "long", hour: "numeric", minute: "2-digit", hour12: true })}
                        {item.note && ` · ${item.note}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="px-6 py-7 sm:px-8 sm:py-8">
              <h2 className="text-2xl">House rules</h2>
              <p className="mt-5 leading-relaxed text-muted">{HOUSE_RULES}</p>
            </Card>
          </aside>
        }
      />
    </>
  );
}

/* "Just now", "5 minutes ago", "3 hours ago", "Yesterday", "Tue, 9 Feb" */
function ago(date: Date, now: Date, timeZone: string) {
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  if (hours < 48) return "Yesterday";
  return format(date, timeZone, { weekday: "short", day: "numeric", month: "short" });
}
