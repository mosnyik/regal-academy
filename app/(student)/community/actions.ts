"use server";

import { requireStudent } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { postCategories, type PostCategory } from "./types";

/* Posting and liking, as the signed-in student. Row Level Security checks
   they belong to the cohort; these check the input. */

export async function createPost(body: string, category: PostCategory): Promise<{ id: string } | { error: string }> {
  const me = await requireStudent();
  const text = body.trim();
  if (!text || text.length > 2000) return { error: "Posts are 1 to 2,000 characters." };
  if (!postCategories.includes(category)) return { error: "Choose a category." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .insert({ cohort_id: me.cohort.id, author_id: me.id, category, body: text })
    .select("id")
    .single();
  if (error) return { error: "Your post wasn't saved. Try again." };
  return { id: data.id };
}

export async function setLike(postId: string, liked: boolean) {
  const me = await requireStudent();
  const supabase = await createClient();
  const { error } = liked
    ? await supabase.from("post_likes").upsert({ post_id: postId, user_id: me.id }, { ignoreDuplicates: true })
    : await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", me.id);
  return { ok: !error };
}
