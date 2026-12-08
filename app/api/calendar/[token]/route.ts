import { buildCalendarFeed } from "@/lib/calendar";
import { adminClient } from "@/lib/supabase/admin";

/* A student's class feed, subscribed to from Google Calendar, Apple Calendar
   or Outlook. Calendar apps fetch it without signing in, so the URL holds
   the student's private token (cohort_members.calendar_token); it stops
   working once the student is revoked. */
export async function GET(request: Request, ctx: RouteContext<"/api/calendar/[token]">) {
  const { token } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("Not found", { status: 404 });

  const db = adminClient();
  const { data: member } = await db
    .from("cohort_members")
    .select("revoked_at, cohort:cohorts(id, name), user:users(status)")
    .eq("calendar_token", token)
    .maybeSingle();
  const cohort = member?.cohort as unknown as { id: string; name: string } | null;
  const user = member?.user as unknown as { status: string } | null;
  if (!member || member.revoked_at || !cohort || user?.status === "revoked") {
    return new Response("Not found", { status: 404 });
  }

  const { data: sessions } = await db
    .from("sessions")
    .select("id, week, title, starts_at, ends_at")
    .eq("cohort_id", cohort.id)
    .neq("status", "cancelled")
    .order("starts_at");

  const origin = new URL(request.url).origin;
  const body = buildCalendarFeed({
    name: `Regal Cyber Academy · ${cohort.name}`,
    sessions: (sessions ?? []).map((s) => ({
      id: s.id,
      week: s.week,
      title: s.title,
      start: new Date(s.starts_at),
      end: new Date(s.ends_at),
    })),
    joinUrl: `${origin}/live`,
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="regal-academy.ics"',
      "Cache-Control": "private, max-age=900",
    },
  });
}
