"use server";

import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/* Signs this device out: ends the Supabase session and frees its place in
   the two-device limit. */
export async function signOut() {
  const viewer = await getViewer();
  if (viewer) {
    await adminClient()
      .from("devices")
      .update({ revoked_at: new Date().toISOString() })
      .eq("auth_session_id", viewer.sessionId);
  }
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
