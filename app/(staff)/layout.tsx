import { AppShell, type NavItem } from "@/components/AppShell";
import { staffUser } from "@/lib/mock";
import { can, roleLabels, type Permission } from "@/lib/roles";

/* Staff area: admins, instructors and the owner. The live room (/staff/live)
   sits outside this layout, full screen, like the student classroom.
   The nav shows only what the signed-in role can use (lib/roles.ts).
   TODO(auth): staff only, with the role from the session. */
const nav: (NavItem & { needs?: Permission })[] = [
  { href: "/staff/classes", label: "Classes", icon: "calendar" },
  { href: "/staff/students", label: "Students", icon: "users", needs: "students" },
  { href: "/staff/live", label: "Live room", shortLabel: "Live", icon: "video", needs: "teach" },
  { href: "/staff/team", label: "Team and roles", shortLabel: "Team", icon: "shield", needs: "team" },
];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const items = nav.filter((item) => !item.needs || can(staffUser.role, item.needs));
  return (
    <AppShell nav={items} area="Staff" user={{ name: staffUser.name, detail: roleLabels[staffUser.role] }}>
      {children}
    </AppShell>
  );
}
