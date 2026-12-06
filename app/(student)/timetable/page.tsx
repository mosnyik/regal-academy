import type { Metadata } from "next";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { formatSessionDate } from "@/lib/calendar";
import { timetable, type SessionStatus } from "@/lib/mock";
import { CalendarLinks } from "./CalendarLinks";

export const metadata: Metadata = { title: "Timetable" };

const statusLabel: Record<SessionStatus, string> = {
  attended: "Attended",
  missed: "Missed",
  tonight: "Tonight",
  upcoming: "Upcoming",
};

export default function TimetablePage() {
  return (
    <>
      <PageHeader
        eyebrow={timetable.cohort}
        title="Timetable"
        aside={<p className="text-muted">{timetable.slot}</p>}
      />

      <Card className="mt-12 flex flex-col gap-6 px-7 py-8 md:px-10 xl:flex-row xl:items-center xl:justify-between">
        <h2 className="text-2xl md:text-[1.75rem]">Add classes to your calendar</h2>
        <CalendarLinks calendarName={`Regal Cyber Academy · ${timetable.cohort}`} />
      </Card>

      <table className="mt-10 w-full sm:mt-12 border-separate border-spacing-0 text-left">
        <caption className="sr-only">
          {timetable.cohort} classes, {timetable.slot}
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
          {timetable.sessions.map((s) => {
            const date = formatSessionDate(s.date);
            const week = String(s.week).padStart(2, "0");

            if (s.status === "tonight") {
              // Tonight's class: a dark rounded band with the join button.
              const cell = "bg-ink py-5 text-white sm:py-6";
              return (
                <tr key={s.week} aria-current="date">
                  <td className={`${cell} rounded-l-xl pl-4 align-top sm:pl-5 sm:align-middle md:pl-7`}>
                    <span className="font-display text-2xl font-medium tracking-[-0.02em]">{week}</span>
                  </td>
                  <td className={`${cell} hidden md:table-cell`}>{date}</td>
                  <td className={`${cell} rounded-r-xl pr-4 font-medium sm:rounded-r-none`}>
                    {s.title}
                    <span className="mt-1 block text-sm font-normal text-on-dark md:hidden">{date} · Tonight</span>
                    <ButtonLink href="/live" variant="light" className="mt-4 h-10 px-5 sm:hidden">
                      Join tonight
                    </ButtonLink>
                  </td>
                  <td className={`${cell} hidden rounded-r-xl pr-3 text-right sm:table-cell md:pr-5`}>
                    <ButtonLink href="/live" variant="light" className="h-10 px-5">
                      Join tonight
                    </ButtonLink>
                  </td>
                </tr>
              );
            }

            const done = s.status === "attended" || s.status === "missed";
            const cell = "border-b border-line py-6";
            return (
              <tr key={s.week}>
                <td className={`${cell} align-top sm:align-middle`}>
                  <span className="font-display text-2xl font-medium tracking-[-0.02em]">{week}</span>
                </td>
                <td className={`${cell} hidden md:table-cell ${done ? "text-muted" : ""}`}>{date}</td>
                <td className={`${cell} pr-4 ${done ? "text-muted" : ""}`}>
                  {s.title}
                  <span className="mt-1 block text-sm text-muted md:hidden">
                    {date}
                    <span className={`sm:hidden ${s.status === "missed" ? "text-danger" : ""}`}>
                      {" · "}
                      {statusLabel[s.status]}
                    </span>
                  </span>
                </td>
                <td
                  className={`${cell} hidden text-right text-sm sm:table-cell ${
                    s.status === "missed" ? "text-danger" : done ? "text-ink" : "text-muted"
                  }`}
                >
                  {statusLabel[s.status]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
