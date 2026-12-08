/* Shared by the community page (server) and its feed (client). Values match
   the post_category type in the database. */
export const postCategories = ["Questions", "Study groups", "Jobs", "Wins"] as const;
export type PostCategory = (typeof postCategories)[number];

export type Post = {
  id: string;
  author: string;
  /* Set for staff, shown next to their name. */
  role?: "Coach";
  category: PostCategory;
  when: string;
  body: string;
  likes: number;
  likedByMe: boolean;
  replies: number;
  pinned: boolean;
};
