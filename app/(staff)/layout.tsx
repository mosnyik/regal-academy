import { AppShell, type NavItem } from "@/components/AppShell";
import { staffUser } from "@/lib/mock";

/* Staff area: admins, instructors and the owner. The live room (/staff/live)
   sits outside this layout, full screen, like the student classroom.
   TODO(auth): staff only, and the nav depends on the role. */
const nav: NavItem[] = [
  { href: "/staff/classes", label: "Classes", icon: "calendar" },
  { href: "/staff/students", label: "Students", icon: "users" },
  { href: "/staff/live", label: "Live room", shortLabel: "Live", icon: "video" },
];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell nav={nav} area="Staff" user={{ name: staffUser.name, detail: staffUser.role }}>
      {children}
    </AppShell>
  );
}
