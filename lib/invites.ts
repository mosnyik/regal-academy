import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";

/* Staff invitations. The link holds a random token; only its SHA-256 hash is
   stored, so a database leak doesn't leak working links. Valid once, for 7
   days (staff_invites.expires_at). */

export function newInviteToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export type InviteLookup =
  | { status: "pending"; id: string; email: string; name: string; role: "instructor" | "admin"; invitedBy: string }
  | { status: "accepted" | "expired" | "invalid" };

/* Read with the secret key: the invited person isn't signed in yet. */
export async function findInvite(token: string): Promise<InviteLookup> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return { status: "invalid" };
  const db = adminClient();
  const { data } = await db
    .from("staff_invites")
    .select("id, email, name, role, invited_by, expires_at, accepted_at, cancelled_at")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (!data || data.cancelled_at) return { status: "invalid" };
  if (data.accepted_at) return { status: "accepted" };
  if (new Date(data.expires_at) <= new Date()) return { status: "expired" };
  const { data: inviter } = await db.from("users").select("name").eq("id", data.invited_by ?? "").maybeSingle();
  return {
    status: "pending",
    id: data.id,
    email: data.email,
    name: data.name,
    role: data.role,
    invitedBy: inviter?.name ?? "The academy owner",
  };
}
