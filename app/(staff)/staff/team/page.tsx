import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { permissions, roleLabels, type StaffRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { TeamAdmin, type Row } from "./TeamAdmin";

export const metadata: Metadata = { title: "Team and roles" };

const roles = ["instructor", "admin", "owner"] as const;

/* The owner's view of the staff (design/11-owner-team-and-roles.png): who is
   on the team, their roles, and inviting someone new. Invitations arrive at
   /invite/<token>. Only the owner manages the team. */
export default async function TeamPage() {
  const me = await requireStaff("team");
  const supabase = await createClient();
  const now = new Date();
  const [{ data: staff }, { data: invites }, { data: devices }, { data: live }] = await Promise.all([
    supabase
      .from("users")
      .select("id, name, email, role, last_seen_at")
      .in("role", ["instructor", "admin", "owner"])
      .neq("status", "revoked")
      .order("created_at"),
    supabase
      .from("staff_invites")
      .select("id, name, email, role, expires_at")
      .is("accepted_at", null)
      .is("cancelled_at", null)
      .gt("expires_at", now.toISOString())
      .order("created_at"),
    supabase.from("devices").select("user_id, last_seen_at").is("revoked_at", null),
    supabase.from("sessions").select("instructor_id").eq("status", "live"),
  ]);

  const teaching = new Set((live ?? []).map((s) => s.instructor_id as string));
  const lastSeen = (id: string, fallback: string | null) => {
    const times = (devices ?? []).filter((d) => d.user_id === id).map((d) => d.last_seen_at as string);
    const latest = [fallback, ...times].filter(Boolean).sort().at(-1);
    return latest ? new Date(latest) : null;
  };

  const members: Row[] = [
    ...(staff ?? []).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role as StaffRole,
      lastActive: u.id === me.id ? "Now" : teaching.has(u.id) ? "Live now" : ago(lastSeen(u.id, u.last_seen_at), now),
    })),
    ...(invites ?? []).map((i) => ({
      id: i.id,
      name: i.name,
      email: i.email,
      role: i.role as StaffRole,
      lastActive: "Invite sent",
      invited: true,
    })),
  ];

  return (
    <>
      <TeamAdmin members={members} me={me.email} />

      <section className="mt-16 md:mt-20" aria-labelledby="roles-title">
        <h2 id="roles-title" className="text-2xl md:text-[1.75rem]">
          What each role can do
        </h2>
        <table className="mt-6 w-full border-separate border-spacing-0 text-left md:mt-8">
          <thead>
            <tr className="text-muted">
              <th scope="col" className="border-b border-line-strong pb-4 font-normal">
                Permission
              </th>
              {roles.map((r) => (
                <th
                  key={r}
                  scope="col"
                  className="w-20 border-b border-line-strong pb-4 text-center text-sm font-normal sm:w-28 sm:text-base md:w-36"
                >
                  {roleLabels[r]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.map((p) => (
              <tr key={p.key}>
                <th scope="row" className="border-b border-line py-5 pr-4 font-normal">
                  {p.label}
                </th>
                {roles.map((r) => {
                  const yes = p.roles.includes(r);
                  return (
                    <td
                      key={r}
                      className={"border-b border-line py-5 text-center " + (yes ? "text-teal-deep" : "text-muted")}
                    >
                      {yes ? "Yes" : "No"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function ago(date: Date | null, now: Date) {
  if (!date) return "Never";
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 5) return "Now";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
