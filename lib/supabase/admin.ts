import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

let client: SupabaseClient | null = null;

/* The secret-key client. Bypasses Row Level Security: only for what a user
   can't do as themselves (sign-in, creating accounts, signing devices out,
   reading the marketing site's enrollments), and only after the caller's
   role has been checked. Never import this into a Client Component. */
export function adminClient(): SupabaseClient {
  if (client) return client;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set (see .env.example).");
  client = createClient(supabaseEnv().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
