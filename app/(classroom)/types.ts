/* Shared by the live room pages (server) and their clients. */
export type ChatMessage = {
  id: string;
  userId: string;
  author: string;
  /* "19:24", in the cohort's time zone. */
  time: string;
  body: string;
  role?: "instructor" | "you";
  question?: boolean;
  answered?: boolean;
};

export type ReactionKind = "thumbsUp" | "check" | "heart" | "clock";

export type LiveSession = {
  id: string;
  title: string;
  week: number | null;
  instructor: string;
  /* Seconds since the class started, when the page was rendered. */
  elapsedSeconds: number;
  timeZone: string;
};

/* Mux Player's tokens for a signed (and, with DRM on, encrypted) stream. */
export type Playback = {
  playbackId: string;
  tokens: { playback: string; drm?: string; thumbnail: string };
} | null;
