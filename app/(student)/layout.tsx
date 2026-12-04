import { AppShell, type NavItem } from "@/components/AppShell";
import { student } from "@/lib/mock";

const nav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/timetable", label: "Timetable", icon: "calendar" },
  { href: "/live", label: "Live class", icon: "video" },
  { href: "/recordings", label: "Recordings", icon: "play" },
  { href: "/lab", label: "Lab", icon: "flask" },
  { href: "/community", label: "Community", icon: "chat" },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell nav={nav} user={{ name: student.name, detail: student.cohort }}>
      {children}
    </AppShell>
  );
}
