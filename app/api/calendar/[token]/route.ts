import { buildCalendarFeed } from "@/lib/calendar";
import { timetable } from "@/lib/mock";

/* The cohort's class feed, subscribed to from Google Calendar, Apple Calendar
   or Outlook. Public for now: once auth is in place this should be a
   per-student URL with an unguessable token, so it can be revoked. */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const body = buildCalendarFeed({
    name: `Regal Cyber Academy · ${timetable.cohort}`,
    timeZone: timetable.timeZone,
    startTime: timetable.startTime,
    endTime: timetable.endTime,
    sessions: timetable.sessions,
    joinUrl: `${origin}/live`,
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="regal-academy.ics"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
