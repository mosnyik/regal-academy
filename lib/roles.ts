/* What each staff role can do (design/11-owner-team-and-roles.png, and the
   architecture doc: "Role decides every permission"). The single source for
   the staff nav and the table on the Team and roles page.

   The server checks them too (requireStaff in lib/auth.ts, in every page
   and action), since hiding a link is not a permission check. */

export type StaffRole = "instructor" | "admin" | "owner";

export const roleLabels: Record<StaffRole, string> = {
  instructor: "Instructor",
  admin: "Admin",
  owner: "Owner",
};

export type Permission = "teach" | "schedule" | "students" | "recordings" | "team";

export const permissions: { key: Permission; label: string; roles: StaffRole[] }[] = [
  { key: "teach", label: "Teach, record and moderate classes", roles: ["instructor", "admin", "owner"] },
  { key: "schedule", label: "Schedule classes", roles: ["admin", "owner"] },
  { key: "students", label: "Manage students and send invites", roles: ["admin", "owner"] },
  { key: "recordings", label: "Release recordings", roles: ["admin", "owner"] },
  { key: "team", label: "Manage team and roles", roles: ["owner"] },
];

export function can(role: StaffRole, permission: Permission) {
  return permissions.some((p) => p.key === permission && p.roles.includes(role));
}
