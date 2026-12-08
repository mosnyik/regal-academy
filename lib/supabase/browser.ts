"use client";

import { createBrowserClient } from "@supabase/ssr";

/* For live updates in the browser (Realtime chat, reactions, hands). Reads
   are still limited by Row Level Security. */
export function browserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set.");
  return createBrowserClient(url, key);
}
