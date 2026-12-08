import type { Metadata } from "next";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { requireStudent } from "@/lib/auth";
import { cohortSessions, format, shortDate, zoneName } from "@/lib/data/classes";
import { attendedSessionIds, studentStatus, type SessionStatus } from "@/lib/data/student";
import { createClient } from "@/lib/supabase/server";
import { CalendarLinks } from "./CalendarLinks";

export const metadata: Metadata = { title: "Timetable" };

const statusLabel: Record<SessionStatus, string> = {
  attended: "Attended",
  missed: "Missed",
  tonight: "Tonight",
  upcoming: "Upcoming",
};

export default async function TimetablePage() {
  const me = await requireStudent();
  const tz = me.cohort.timeZone;
  const now = new Date();
  const supabase = await createClient();
  const [sessions, attended, { data: membership }] = await Promise.all([
    cohortSessions(me.cohort.id),
    attendedSessionIds(me.id),
    supabase.from("cohort_members").select("calendar_token").eq("user_id", me.id).eq("cohort_id", me.cohort.id).single(),
  ]);
  const first = sessions[0];
  const slot = first
    ? `${format(first.startsAt, tz, { weekday: "long" })}s, ${format(first.startsAt, tz, { hour: "numeric", minute: "2-digit", hour12: true })} to ${format(first.endsAt, tz, { hour: "numeric", minute: "2-digit", hour12: true })} ${zoneName(tz)}`.replace(/ ?([ap])m/gi, (_, h: string) => ` ${h.toUpperCase()}M`)
    : "No classes scheduled yet";

  return (
    <>
      <PageHeader eyebrow={me.cohort.name} title="Timetable" aside={<p className="text-muted">{slot}</p>} />

      <Card className="mt-12 flex flex-col gap-6 px-7 py-8 md:px-10 xl:flex-row xl:items-center xl:justify-between">
        <h2 className="text-2xl md:text-[1.75rem]">Add classes to your calendar</h2>
        <CalendarLinks
          calendarName={`Regal Cyber Academy · ${me.cohort.name}`}
          feedPath={`/api/calendar/${membership?.calendar_token}`}
        />
      </Card>

      <table className="mt-10 w-full sm:mt-12 border-separate border-spacing-0 text-left">
        <caption className="sr-only">
          {me.cohort.name} classes, {slot}
        </caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="w-14 border-b border-line-strong pb-4 font-normal sm:w-24">
              Week
            </th>
            <th scope="col" className="hidden w-40 border-b border-line-strong pb-4 font-normal md:table-cell">
              Date
            </th>
            <th scope="col" className="border-b border-line-strong pb-4 font-normal">
              Class
            </th>
            <th scope="col" className="hidden border-b border-line-strong pb-4 text-right font-normal sm:table-cell">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const date = shortDate(s.startsAt, tz);
            const week = String(s.week).padStart(2, "0");
            const status = studentStatus(s, now, attended, tz);

            if (status === "tonight") {
              // Tonight's class: a light teal band with the join button.
              const cell = "bg-teal-soft py-5 text-ink sm:py-6";
              return (
                <tr key={s.id} aria-current="date">
                  <td className={`${cell} rounded-l-xl pl-4 align-top sm:pl-5 sm:align-middle md:pl-7`}>
                    <span className="font-display text-2xl">{week}</span>
                  </td>
                  <td className={`${cell} hidden md:table-cell`}>{date}</td>
                  <td className={`${cell} rounded-r-xl pr-4 font-medium sm:rounded-r-none`}>
                    {s.title}
                    <span className="mt-1 block text-sm font-normal text-teal-deep md:hidden">{date} · Tonight</span>
                    <ButtonLink href="/live" className="mt-4 h-10 px-5 sm:hidden">
                      Join tonight
                    </ButtonLink>
                  </td>
                  <td className={`${cell} hidden rounded-r-xl pr-3 text-right sm:table-cell md:pr-5`}>
                    <ButtonLink href="/live" className="h-10 px-5">
                      Join tonight
                    </ButtonLink>
                  </td>
                </tr>
              );
            }

            const done = status === "attended" || status === "missed";
            const cell = "border-b border-line py-6";
            return (
              <tr key={s.id}>
                <td className={`${cell} align-top sm:align-middle`}>
                  <span className="font-display text-2xl">{week}</span>
                </td>
                <td className={`${cell} hidden md:table-cell ${done ? "text-muted" : ""}`}>{date}</td>
                <td className={`${cell} pr-4 ${done ? "text-muted" : ""}`}>
                  {s.title}
                  <span className="mt-1 block text-sm text-muted md:hidden">
                    {date}
                    <span className={`sm:hidden ${status === "missed" ? "text-danger" : ""}`}>
                      {" · "}
                      {statusLabel[status]}
                    </span>
                  </span>
                </td>
                <td
                  className={`${cell} hidden text-right text-sm sm:table-cell ${
                    status === "missed" ? "text-danger" : done ? "text-ink" : "text-muted"
                  }`}
                >
                  {statusLabel[status]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
