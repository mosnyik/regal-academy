/* Calendar helpers for the class timetable: turning New York wall-clock times
   into UTC instants, and writing the iCalendar (.ics) feed. */

type Session = { week: number; date: string; title: string };

/* "Thu, 28 Jan" for a YYYY-MM-DD date, independent of the server's zone. */
export function formatSessionDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(/^(\w+) /, "$1, ");
}

/* Offset of `timeZone` from UTC at `instant`, in milliseconds. */
function zoneOffset(instant: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - instant;
}

/* The UTC instant of a wall-clock date and time ("2027-02-18", "19:00") in `timeZone`. */
export function zonedTimeToUtc(date: string, time: string, timeZone: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  // Two passes settle the offset on either side of a daylight-saving change.
  let utc = wall - zoneOffset(wall, timeZone);
  utc = wall - zoneOffset(utc, timeZone);
  return new Date(utc);
}

function icsDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function buildCalendarFeed(opts: {
  name: string;
  timeZone: string;
  startTime: string;
  endTime: string;
  sessions: Session[];
  joinUrl: string;
}) {
  const stamp = icsDate(new Date());
  const events = opts.sessions.flatMap((s) => [
    "BEGIN:VEVENT",
    `UID:week-${s.week}-${s.date}@regal-academy`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsDate(zonedTimeToUtc(s.date, opts.startTime, opts.timeZone))}`,
    `DTEND:${icsDate(zonedTimeToUtc(s.date, opts.endTime, opts.timeZone))}`,
    `SUMMARY:${icsText(`Week ${s.week}: ${s.title}`)}`,
    `DESCRIPTION:${icsText(`Regal Cyber Academy live class. Join at ${opts.joinUrl}`)}`,
    `URL:${opts.joinUrl}`,
    "END:VEVENT",
  ]);

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Regal Cyber Academy//Timetable//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(opts.name)}`,
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
