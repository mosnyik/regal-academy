"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Icons } from "@/components/Icons";
import { Avatar, Card, buttonClass } from "@/components/ui";
import { postCategories, type Post, type PostCategory } from "@/lib/mock";

type Filter = "All" | PostCategory;

type Props = { initialPosts: Post[]; viewerName: string; aside: ReactNode };

/* Category filters, composer and the post list. Posts and likes are kept in
   the page only (mock) until the data layer is in place. */
export function CommunityFeed({ initialPosts, viewerName, aside }: Props) {
  const [posts, setPosts] = useState(initialPosts);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("All");

  // Pinned posts first, then newest first (the list is kept newest first).
  const shown = posts
    .filter((p) => filter === "All" || p.category === filter)
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));

  function toggleLike(id: string) {
    setLiked((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function addPost(body: string, category: PostCategory) {
    setPosts((list) => [
      { id: `local-${Date.now()}`, author: viewerName, category, when: "Just now", body, likes: 0, replies: 0 },
      ...list,
    ]);
    if (filter !== "All" && filter !== category) setFilter("All");
  }

  return (
    <>
      <div role="group" aria-label="Filter posts" className="mt-10 flex flex-wrap gap-3">
        {(["All", ...postCategories] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={
              "h-11 rounded-full px-6 transition-colors " +
              (filter === f ? "bg-ink text-white" : "border border-line-strong text-ink hover:bg-surface")
            }
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-8 grid items-start gap-10 xl:grid-cols-[1fr_340px] xl:gap-8">
        <div className="space-y-5">
          <Composer
            viewerName={viewerName}
            defaultCategory={filter === "All" ? "Questions" : filter}
            onPost={addPost}
          />

          {shown.length === 0 && (
            <p className="rounded-xl bg-surface px-7 py-6 text-muted">No posts in {filter} yet. Start one above.</p>
          )}

          <ul className="space-y-5">
            {shown.map((post) => (
              <li key={post.id}>
                <PostCard post={post} liked={liked.has(post.id)} onLike={() => toggleLike(post.id)} />
              </li>
            ))}
          </ul>
        </div>

        {aside}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Composer */

function Composer({
  viewerName,
  defaultCategory,
  onPost,
}: {
  viewerName: string;
  defaultCategory: PostCategory;
  onPost: (body: string, category: PostCategory) => void;
}) {
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<PostCategory | null>(null);
  const ids = useId();
  const chosen = category ?? defaultCategory;
  const open = body.length > 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    onPost(text, chosen);
    setBody("");
    setCategory(null);
  }

  return (
    <Card className="px-5 py-5 sm:px-7">
      <form onSubmit={submit}>
        <div className="flex items-start gap-4">
          <Avatar name={viewerName} />
          <label htmlFor={`${ids}-body`} className="sr-only">
            Share something with the cohort
          </label>
          <textarea
            id={`${ids}-body`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share something with the cohort"
            rows={open ? 3 : 1}
            className="min-h-10 flex-1 resize-none bg-transparent py-2 leading-relaxed placeholder:text-muted focus:outline-none"
          />
          {!open && (
            <button type="submit" disabled className={buttonClass("primary", "md", "shrink-0")}>
              Post
            </button>
          )}
        </div>

        {open && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 sm:pl-14">
            <label className="flex items-center gap-3 text-sm text-muted">
              Post in
              <select
                value={chosen}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="h-10 rounded-full border border-line-strong bg-white px-4 text-ink focus:border-teal focus:outline-none"
              >
                {postCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={!body.trim()} className={buttonClass("primary", "md")}>
              Post
            </button>
          </div>
        )}
      </form>
    </Card>
  );
}

/* ---------------------------------------------------------------- Post */

function PostCard({ post, liked, onLike }: { post: Post; liked: boolean; onLike: () => void }) {
  const likes = post.likes + (liked ? 1 : 0);

  return (
    <Card className="px-6 py-7 sm:px-9 sm:py-8">
      <article>
        <header className="flex items-start gap-4">
          <Avatar name={post.author} tone={post.avatarTone ?? "ink"} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-medium">
              {post.author}
              {post.role && <span className="ml-1.5 text-sm font-medium text-teal-deep">{post.role}</span>}
            </p>
            <p className="mt-1 text-sm text-muted">
              {post.category} · {post.when}
            </p>
          </div>
          {post.pinned && (
            <span className="rounded-full bg-mint-soft px-3 py-1 text-sm text-teal-deep">Pinned</span>
          )}
        </header>

        <p className="mt-5 leading-relaxed">{post.body}</p>

        <footer className="mt-5 flex items-center gap-6 text-muted">
          <button
            type="button"
            aria-pressed={liked}
            aria-label={`${liked ? "Unlike" : "Like"}, ${likes} ${likes === 1 ? "like" : "likes"}`}
            onClick={onLike}
            className={
              "-ml-1.5 inline-flex items-center gap-2 rounded-full px-1.5 py-1 transition-colors hover:text-ink " +
              (liked ? "text-teal-deep [&_path]:fill-current" : "")
            }
          >
            {Icons.heart}
            <span aria-hidden="true">{likes}</span>
          </button>
          <p className="inline-flex items-center gap-2">
            {Icons.comment}
            <span className="sr-only">Replies: </span>
            {post.replies}
          </p>
        </footer>
      </article>
    </Card>
  );
}
