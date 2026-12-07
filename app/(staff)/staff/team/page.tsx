import type { Metadata } from "next";
import { staffUser, team } from "@/lib/mock";
import { can, permissions, roleLabels } from "@/lib/roles";
import { TeamAdmin } from "./TeamAdmin";

export const metadata: Metadata = { title: "Team and roles" };

const roles = ["instructor", "admin", "owner"] as const;

/* The owner's view of the staff (design/11-owner-team-and-roles.png): who is
   on the team, their roles, and inviting someone new. Invitations arrive at
   /invite/<token>. Only the owner manages the team.
   TODO(auth): refuse anyone without the "team" permission on the server. */
export default function TeamPage() {
  if (!can(staffUser.role, "team")) {
    return <p className="text-muted">Only the academy owner can manage the team.</p>;
  }

  return (
    <>
      <TeamAdmin initialMembers={team} me={staffUser.email} />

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
