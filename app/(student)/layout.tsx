import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell, type NavItem } from "@/components/AppShell";
import { requireStudent } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";

const nav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", icon: "home" },
  { href: "/timetable", label: "Timetable", icon: "calendar" },
  { href: "/live", label: "Live class", shortLabel: "Live", icon: "video" },
  { href: "/recordings", label: "Recordings", icon: "play" },
  { href: "/lab", label: "Lab", icon: "flask" },
  { href: "/community", label: "Community", icon: "chat" },
];

/* The student area. Everything in it depends on who is signed in, so it
   renders per request, inside this Suspense boundary. */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}

async function StudentShell({ children }: { children: React.ReactNode }) {
  const me = await requireStudent();
  // Until they replace the password from their welcome email.
  const { data: login } = await adminClient()
    .from("enrollments")
    .select("must_change_password")
    .eq("username", me.email)
    .not("paid_at", "is", null)
    .order("paid_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (login?.must_change_password) redirect("/account/password");

  return (
    <AppShell nav={nav} user={{ name: me.name, detail: me.cohort.name }}>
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
