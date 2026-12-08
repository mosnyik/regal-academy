import { Suspense } from "react";
import { AppShell, type NavItem } from "@/components/AppShell";
import { requireStaff } from "@/lib/auth";
import { can, roleLabels, type Permission } from "@/lib/roles";

/* Staff area: admins, instructors and the owner. The live room (/staff/live)
   sits outside this layout, full screen, like the student classroom.
   The nav shows only what the signed-in role can use (lib/roles.ts); each
   page and action checks the permission again on the server, and Row Level
   Security guards the data. */
const nav: (NavItem & { needs?: Permission })[] = [
  { href: "/staff/classes", label: "Classes", icon: "calendar" },
  { href: "/staff/students", label: "Students", icon: "users", needs: "students" },
  { href: "/staff/live", label: "Live room", shortLabel: "Live", icon: "video", needs: "teach" },
  { href: "/staff/team", label: "Team and roles", shortLabel: "Team", icon: "shield", needs: "team" },
];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}

async function StaffShell({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const items = nav.filter((item) => !item.needs || can(me.role, item.needs));
  return (
    <AppShell nav={items} area="Staff" user={{ name: me.name, detail: roleLabels[me.role] }}>
      {children}
    </AppShell>
  );
}

function Loading() {
  return (
    <p role="status" className="p-10 text-muted">
      Loading…
    </p>
  );
}
