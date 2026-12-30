import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { supabaseEnv } from "./env";

/* The signed-in user's client: reads and writes as them, so Row Level
   Security decides what they see. Use this for everything a user does. */
export async function createClient() {
  // Supabase compares the session's expiry with Date.now() as soon as the client
  // exists. cookies() alone still lets that run in a prefetch prerender, which
  // Next rejects; connection() waits for the real request.
  await connection();
  const store = await cookies();
  const { url, publishableKey } = supabaseEnv();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        // Server Components can't set cookies; proxy.ts refreshes the session.
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {}
      },
    },
  });
}
