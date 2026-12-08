"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Button, PageHeader } from "@/components/ui";
import { scheduleClass } from "./actions";

type Base = { id: string; week: number | null; title: string; when: string; instructor: string };

export type ClassRow =
  | (Base & {
      status: "held";
      attended: number;
      minutes: number | null;
      recorded: boolean;
      rating: number | null;
      replies: number;
    })
  | (Base & { status: "live"; attending: number; recording: boolean })
  | (Base & { status: "upcoming" });

type Props = {
  eyebrow: string;
  cohortId: string;
  timeZone: string;
  rows: ClassRow[];
  enrolled: number;
  instructors: { id: string; name: string }[];
  canSchedule: boolean;
};

const duration = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;

/* Every column's text for one class, shared by the table and the phone list. */
function cells(row: ClassRow, enrolled: number) {
  switch (row.status) {
    case "held":
      return {
        attended: <>{row.attended} of {enrolled}</>,
        // Phones drop "Held," so the duration stays on one line.
        recording: !row.recorded ? (
          <span className="text-muted">Not recorded</span>
        ) : (
          <span className="whitespace-nowrap text-muted">
            <span className="hidden md:inline">Held{row.minutes !== null && ", "}</span>
            {row.minutes !== null && duration(row.minutes)}
          </span>
        ),
        feedback:
          row.rating === null ? (
            <span className="text-muted">No replies</span>
          ) : (
            <>
              {row.rating.toFixed(1)} of 5
              <span className="block text-sm text-muted">
                {row.replies} {row.replies === 1 ? "reply" : "replies"}
              </span>
            </>
          ),
      };
    case "live":
      return {
        attended: <>Live, {row.attending}</>,
        recording: row.recording ? <span className="text-teal-deep">Recording now</span> : <span className="text-muted">Not recording</span>,
        feedback: <span className="text-muted">After class</span>,
      };
    case "upcoming":
      return {
        attended: <span className="text-muted">Upcoming</span>,
        recording: <span className="text-muted">Not yet</span>,
        feedback: <span className="text-muted">Not yet</span>,
      };
  }
}

export function ClassesTable({ eyebrow, cohortId, timeZone, rows, enrolled, instructors, canSchedule }: Props) {
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  /* By default: every class so far, tonight's, and the next one. */
  const nextUpcoming = rows.findIndex((r) => r.status === "upcoming");
  const cutoff = nextUpcoming === -1 ? rows.length : nextUpcoming + 1;
  const shown = showAll ? rows : rows.slice(0, cutoff);

  function schedule(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    form.set("cohort", cohortId);
    startTransition(async () => {
      const result = await scheduleClass(form);
      if (!result.ok) return setError(result.error);
      setError("");
      setShowAll(true);
      setNotice(`Scheduled “${result.title}”.`);
      formEl.reset();
      dialogRef.current?.close();
    });
  }

  const week = (r: ClassRow) => (r.week === null ? "Extra" : String(r.week).padStart(2, "0"));

  return (
    <>
      <PageHeader
        eyebrow={eyebrow}
        title="Classes"
        aside={canSchedule && <Button onClick={() => dialogRef.current?.showModal()}>Schedule class</Button>}
      />

      <p role="status" className="mt-6 text-teal-deep empty:hidden">
        {notice}
      </p>

      {/* md and up: a table */}
      <table className="mt-10 hidden w-full border-separate border-spacing-0 text-left md:table">
        <caption className="sr-only">Classes in this cohort</caption>
        <thead>
          <tr className="text-muted">
            {["Week", "Class", "Instructor", "Attended", "Recording", "Feedback"].map((h, i) => (
              <th
                key={h}
                scope="col"
                className={
                  "border-b border-line-strong pb-4 font-normal " +
                  (i === 0 ? "w-20 lg:w-24 " : "") +
                  (h === "Instructor" ? "hidden xl:table-cell" : "")
                }
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const c = cells(r, enrolled);
            const live = r.status === "live";
            const td = "border-b border-line py-5 pr-4 align-middle " + (live ? "bg-surface" : "");
            return (
              <tr key={r.id} aria-current={live ? "date" : undefined}>
                <td className={`${td} font-display tabular-nums ${live ? "pl-4" : ""} ${r.week === null ? "text-base text-teal-deep" : "text-2xl"}`}>
                  {week(r)}
                </td>
                <td className={td}>
                  {live ? (
                    <Link href={`/staff/live?session=${r.id}`} className="font-medium hover:text-teal-deep">
                      {r.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{r.title}</span>
                  )}
                  <span className="mt-1 block text-[0.95rem] text-muted">{r.when}</span>
                </td>
                <td className={`${td} hidden xl:table-cell`}>{r.instructor}</td>
                <td className={`${td} tabular-nums`}>{c.attended}</td>
                <td className={td}>{c.recording}</td>
                <td className={`${td} tabular-nums`}>{c.feedback}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Phones: a list */}
      <ul className="mt-8 divide-y divide-line border-y border-line md:hidden">
        {shown.map((r) => {
          const c = cells(r, enrolled);
          const live = r.status === "live";
          return (
            <li key={r.id} className={"py-5 " + (live ? "-mx-5 bg-surface px-5 sm:-mx-8 sm:px-8" : "")}>
              <div className="flex gap-4">
                <span className={"w-10 shrink-0 font-display tabular-nums " + (r.week === null ? "pt-0.5 text-sm text-teal-deep" : "text-xl")}>
                  {week(r)}
                </span>
                <div className="min-w-0 flex-1">
                  {live ? (
                    <Link href={`/staff/live?session=${r.id}`} className="font-medium hover:text-teal-deep">
                      {r.title}
                    </Link>
                  ) : (
                    <p className="font-medium">{r.title}</p>
                  )}
                  <p className="mt-1 text-sm text-muted">
                    {r.when} · {r.instructor}
                  </p>
                  <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <dt className="text-muted-2">Attended</dt>
                      <dd className="mt-0.5">{c.attended}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-2">Recording</dt>
                      <dd className="mt-0.5">{c.recording}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-2">Feedback</dt>
                      <dd className="mt-0.5">{c.feedback}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex items-center gap-4 text-muted">
        <p>
          Showing {shown.length} of {rows.length}
        </p>
        {rows.length > cutoff && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="font-medium text-teal-deep hover:text-teal">
            {showAll ? "Show fewer" : "Show all"}
          </button>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="schedule-title"
        className="m-auto w-[min(100%-2rem,520px)] rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9"
      >
        <h2 id="schedule-title" className="text-2xl">
          Schedule a class
        </h2>
        <p className="mt-2 text-muted">It appears in every student&apos;s calendar. Times are in {timeZone.replace("_", " ")} time.</p>
        <form onSubmit={schedule} className="mt-7 space-y-5">
          <Field label="Class title" htmlFor="schedule-title-input">
            <input id="schedule-title-input" name="title" required maxLength={120} className={input} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Date" htmlFor="schedule-date">
              <input id="schedule-date" name="date" type="date" required className={input} />
            </Field>
            <Field label="Starts" htmlFor="schedule-time">
              <input id="schedule-time" name="time" type="time" required defaultValue="19:00" className={input} />
            </Field>
          </div>
          <Field label="Instructor" htmlFor="schedule-instructor">
            <select id="schedule-instructor" name="instructor" className={input}>
              {instructors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3 pt-3">
            <Button type="button" variant="outline" onClick={() => dialogRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Schedule class"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

const input =
  "block h-12 w-full rounded-xl border border-line-strong bg-white px-4 text-base focus:border-teal focus:outline-none";

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
