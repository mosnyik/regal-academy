"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type ChangeEvent, type FormEvent, type ReactNode, type RefObject } from "react";
import { Icons } from "@/components/Icons";
import { Button, Card, Chip, Eyebrow } from "@/components/ui";
import { addStudents, releaseLogins, setWelcomeEmails, restoreStudent, revokeStudent, signOutDevice } from "./actions";
import type { ActionResult, CohortStudent, Limits, WelcomeControl } from "./types";

type Props = {
  cohorts: { id: string; name: string }[];
  cohortId: string;
  students: CohortStudent[];
  welcome: WelcomeControl;
  limits: Limits;
};

const PAGE = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Each action is a server action (./actions.ts); the page reloads its data
   after one, so the list always shows what's saved. */
export function StudentsAdmin({ cohorts, cohortId, students, limits, welcome }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [busy, startTransition] = useTransition();
  const cohort = cohorts.find((c) => c.id === cohortId)?.name ?? "";
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState("");
  const [managingId, setManagingId] = useState<string | null>(null);

  const releaseRef = useRef<HTMLDialogElement>(null);
  const [batch, setBatch] = useState<string[]>([]);
  const [resend, setResend] = useState(false);
  const [progress, setProgress] = useState("");
  const addRef = useRef<HTMLDialogElement>(null);
  const importRef = useRef<HTMLDialogElement>(null);
  const manageRef = useRef<HTMLDialogElement>(null);

  const enrolled = students.filter((s) => s.status !== "revoked").length;
  const invited = students.filter((s) => s.status === "invited");
  const pending = invited.filter(s => s.welcome === "pending");
  const failed = invited.filter(s => s.welcome === "failed");
  const queued = [...pending, ...failed];
  const sent = students.filter(s => s.welcome === "sent").length;
  const sending = invited.filter(s => s.welcome === "sending").length;

  function confirmRelease(list: CohortStudent[], repeat = false) {
    setBatch(list.flatMap(s => s.applicationId ? [s.applicationId] : []));
    setResend(repeat);
    releaseRef.current?.showModal();
  }

  async function sendBatches(ids: string[], repeat = false): Promise<ActionResult> {
    try {
      for (let i = 0; i < ids.length; i += 4) {
        setProgress(`Processing ${i + 1}–${Math.min(i + 4, ids.length)} of ${ids.length}. Keep this page open.`);
        const result = await releaseLogins(cohortId, ids.slice(i, i + 4), repeat);
        if (!result.ok || ids.length <= 4) return result;
      }
      return { ok: true, notice: "Finished processing the list. Check the email counts below." };
    } finally {
      setProgress("");
      router.refresh();
    }
  }

  const started = students.filter((s) => s.status !== "invited");
  const attendance = started.length && limits.classesHeld
    ? Math.round((started.reduce((sum, s) => sum + s.attended, 0) / (started.length * limits.classesHeld)) * 100)
    : 0;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? students.filter((s) => s.name.toLowerCase().includes(q) || s.email.includes(q)) : students;
  }, [students, query]);
  const shown = showAll || query ? matches : matches.slice(0, PAGE);
  const managing = students.find((s) => s.key === managingId) ?? null;
  const [error, setError] = useState("");

  /* Runs a server action and shows its result. */
  function run(action: () => Promise<ActionResult>, after?: () => void) {
    startTransition(async () => {
      setNotice("");
      let result: ActionResult;
      try {
        result = await action();
        if (result.ok && result.releaseIds?.length) result = await sendBatches(result.releaseIds);
      } catch {
        setError("The request was interrupted. Refresh and check the current status before retrying.");
        return;
      }
      if (result.ok) {
        setNotice(result.notice);
        setError("");
        after?.();
      } else {
        setError(result.error);
      }
    });
  }

  function openManage(id: string) {
    setManagingId(id);
    manageRef.current?.showModal();
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <Eyebrow className="mb-3">Cohort</Eyebrow>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <h1 className="text-4xl md:text-5xl">Students</h1>
            <label className="sr-only" htmlFor="cohort-select">
              Cohort
            </label>
            <select
              id="cohort-select"
              disabled={busy}
              value={cohortId}
              onChange={(e) => router.push(`${pathname}?cohort=${e.target.value}`)}
              className="h-11 rounded-full border border-line-strong bg-white pr-10 pl-5 focus:border-teal focus:outline-none"
            >
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex gap-3 pb-1.5">
          <Button variant="outline" onClick={() => importRef.current?.showModal()}>
            Import CSV
          </Button>
          <Button onClick={() => addRef.current?.showModal()}>Add student</Button>
        </div>
      </header>

      <Card className="mt-7 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl">Student welcome emails</h2>
          <button
            type="button" role="switch" aria-label={`Student welcome emails for ${cohort}`}
            aria-checked={welcome.enabled} disabled={!welcome.available || busy}
            onClick={() => welcome.enabled
              ? run(() => setWelcomeEmails(cohortId, false))
              : confirmRelease(queued)}
            className="flex min-h-11 items-center gap-3 rounded-full text-sm font-medium disabled:opacity-60"
          >
            {welcome.enabled ? "On" : "Off"}
            <span className={`flex h-7 w-12 items-center rounded-full p-1 ${welcome.enabled ? "justify-end bg-teal-deep" : "bg-muted"}`}>
              <span className="size-5 rounded-full bg-white shadow-sm" />
            </span>
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">
          {!welcome.available ? "Sending is disabled. Check the welcome email migration and database access."
            : welcome.enabled ? "New students receive their enrollment confirmation and login automatically."
            : "New students are registered now. Their login emails will wait until you turn this on."}
        </p>
        {welcome.available && (
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-4 text-sm">
            <span>Pending <strong>{pending.length}</strong></span>
            <span>Sent <strong>{sent}</strong></span>
            <span className={failed.length ? "text-danger" : ""}>Failed <strong>{failed.length}</strong></span>
            {sending > 0 && <span>Sending {sending}</span>}
            {welcome.enabled && queued.length > 0 && (
              <Button type="button" variant="outline" disabled={busy} onClick={() => confirmRelease(queued)}>
                {pending.length ? "Send remaining emails" : "Retry failed emails"}
              </Button>
            )}
          </div>
        )}
        {progress && <p role="status" className="mt-3 text-sm text-teal-deep">{progress}</p>}
      </Card>

      <dialog className={dialogClass} ref={releaseRef} aria-labelledby="release-title">
        <h2 id="release-title" className="text-3xl">{resend ? "Send a new login?" : welcome.enabled ? "Send remaining emails?" : "Enable welcome emails?"}</h2>
        <p className="mt-3 text-muted">
          {resend ? "This replaces the student’s previous temporary password."
            : `${cohort} has ${batch.length} welcome emails ready. Each student will receive their own login, training details and any payment information. New students will receive theirs automatically.`}
        </p>
        <div className="mt-7 flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => releaseRef.current?.close()}>Cancel</Button>
          <Button type="button" disabled={busy} onClick={() => {
            releaseRef.current?.close();
            run(async () => {
              if (!welcome.enabled) {
                const result = await setWelcomeEmails(cohortId, true);
                if (!result.ok || !batch.length) return result;
              }
              return sendBatches(batch, resend);
            });
          }}>
            {resend ? "Send new login" : batch.length ? `Send ${batch.length} ${batch.length === 1 ? "email" : "emails"}` : "Turn on"}
          </Button>
        </div>
      </dialog>

      <p role="status" className="mt-6 break-words text-teal-deep empty:hidden">
        {notice}
      </p>
      {error && (
        <p role="alert" className="mt-6 text-danger">
          {error}
        </p>
      )}

      <div className="mt-8 grid grid-cols-3 gap-2.5 sm:gap-4 md:mt-10 md:gap-6">
        <StatCard label="Enrolled" value={String(enrolled)} />
        <StatCard label="Average attendance" value={`${attendance}%`} />
        <StatCard
          label="Students yet to sign in"
          shortLabel="Yet to sign in"
          value={String(invited.length)}
        />
      </div>

      <div className="mt-10 md:mt-12">
        <label htmlFor="student-search" className="sr-only">
          Search students
        </label>
        <input
          id="student-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or email"
          className="h-12 w-full max-w-[420px] rounded-full border border-line-strong px-5 placeholder:text-muted-2 focus:border-teal focus:outline-none"
        />
      </div>

      {/* md and up: a table */}
      <table className="mt-6 hidden w-full border-separate border-spacing-0 text-left md:table">
        <caption className="sr-only">Students in {cohort}</caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="border-b border-line-strong pb-4 font-normal">
              Student
            </th>
            <th scope="col" className="w-28 border-b border-line-strong pb-4 font-normal lg:w-36">
              Devices
            </th>
            <th scope="col" className="w-28 border-b border-line-strong pb-4 font-normal lg:w-40">
              Attendance
            </th>
            <th scope="col" className="w-44 border-b border-line-strong pb-4 font-normal lg:w-56">
              Status
            </th>
            <th scope="col" className="w-24 border-b border-line-strong pb-4 font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((s) => {
            const revoked = s.status === "revoked";
            const td = "border-b border-line py-5 pr-4 align-middle " + (revoked ? "text-muted" : "");
            return (
              <tr key={s.key}>
                <td className={td}>
                  <span className={"block font-medium " + (revoked ? "text-muted" : "")}>{s.name}</span>
                  <span className="mt-0.5 block text-[0.95rem] text-muted">{s.email}</span>
                </td>
                <td className={`${td} tabular-nums`}>
                  {s.devices.length} of {limits.maxDevices}
                </td>
                <td className={`${td} tabular-nums`}>
                  {s.attended} of {limits.classesHeld}
                </td>
                <td className={td}>
                  <StatusChip student={s} />
                </td>
                <td className={`${td} pr-0 text-right`}>
                  <RowAction student={s} onManage={openManage} onRestore={restore} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Phones: a list */}
      <ul className="mt-6 divide-y divide-line border-y border-line md:hidden">
        {shown.map((s) => (
          <li key={s.key} className="flex items-start gap-4 py-5">
            <div className="min-w-0 flex-1">
              <p className={"font-medium " + (s.status === "revoked" ? "text-muted" : "")}>{s.name}</p>
              <p className="mt-0.5 truncate text-sm text-muted">{s.email}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
                <StatusChip student={s} />
                <span>
                  {s.devices.length} of {limits.maxDevices} devices
                </span>
                <span>
                  {s.attended} of {limits.classesHeld} classes
                </span>
              </div>
            </div>
            <RowAction student={s} onManage={openManage} onRestore={restore} />
          </li>
        ))}
      </ul>

      {shown.length === 0 && <p className="mt-6 text-muted">No students match “{query.trim()}”.</p>}

      <div className="mt-6 flex items-center gap-4 text-muted">
        <p>
          Showing {shown.length} of {query ? matches.length : students.length}
        </p>
        {!query && students.length > PAGE && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="font-medium text-teal-deep hover:text-teal">
            {showAll ? "Show fewer" : "Show all"}
          </button>
        )}
      </div>

      <AddStudentDialog
        dialogRef={addRef}
        existing={students}
        onAdd={(p) => run(() => addStudents(cohortId, [p]))}
      />
      <ImportDialog dialogRef={importRef} existing={students} onImport={(people) => run(() => addStudents(cohortId, people))} />
      <ManageDialog
        dialogRef={manageRef}
        student={managing}
        limits={limits}
        onSignOutDevice={(deviceId) => {
          if (!managing?.userId) return;
          const userId = managing.userId;
          run(() => signOutDevice(userId, deviceId));
        }}
        onResendInvite={welcome.enabled && !busy && managing?.welcome === "sent" ? () => {
          manageRef.current?.close();
          confirmRelease([managing], true);
        } : undefined}
        onRevoke={() => {
          if (!managing?.userId) return;
          const userId = managing.userId;
          run(() => revokeStudent(cohortId, userId), () => manageRef.current?.close());
        }}
      />
    </>
  );

  function restore(key: string) {
    const s = students.find((x) => x.key === key);
    if (!s?.userId) return;
    const userId = s.userId;
    run(() => restoreStudent(cohortId, userId));
  }
}

/* ---------------------------------------------------------------- Pieces */

/* Phones fit all three side by side: smaller type, a shorter label, and the
   action under the number. */
function StatCard({
  label,
  shortLabel,
  value,
  action,
}: {
  label: string;
  shortLabel?: string;
  value: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-start gap-3 px-4 py-4 sm:px-6 sm:py-6 lg:flex-row lg:items-end lg:justify-between lg:gap-4 lg:px-8 lg:py-8">
      <div>
        <p className="text-sm text-muted sm:text-base">
          {shortLabel ? (
            <>
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </>
          ) : (
            label
          )}
        </p>
        <p className="mt-1 font-display text-3xl tabular-nums sm:text-4xl md:text-5xl">{value}</p>
      </div>
      {action}
    </Card>
  );
}

function StatusChip({ student: s }: { student: CohortStudent }) {
  if (s.status === "revoked") return <Chip tone="neutral">Revoked</Chip>;
  if (s.status === "invited") {
    if (s.welcome === "failed") return <Chip tone="danger">Email failed</Chip>;
    return <Chip tone="teal">{s.welcome === "sent" ? "Invite sent" : s.welcome === "sending" ? "Sending" : "Pending"}</Chip>;
  }
  if (s.captureAlerts.length > 0) {
    return (
      <Chip tone="danger">
        {s.captureAlerts.length} capture {s.captureAlerts.length === 1 ? "alert" : "alerts"}
      </Chip>
    );
  }
  return <Chip tone="mint">Active</Chip>;
}

function RowAction({
  student: s,
  onManage,
  onRestore,
}: {
  student: CohortStudent;
  onManage: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  const cls = "shrink-0 font-medium text-teal-deep hover:text-teal";
  return s.status === "revoked" ? (
    <button type="button" onClick={() => onRestore(s.key)} className={cls} aria-label={`Restore ${s.name}`}>
      Restore
    </button>
  ) : (
    <button type="button" onClick={() => onManage(s.key)} className={cls} aria-label={`Manage ${s.name}`}>
      Manage
    </button>
  );
}

const dialogClass =
  "m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,560px)] overflow-y-auto rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9";
const input =
  "block h-12 w-full rounded-xl border border-line-strong bg-white px-4 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none aria-invalid:border-danger";

/* ---------------------------------------------------------------- Add one */

function AddStudentDialog({
  dialogRef,
  existing,
  onAdd,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  existing: CohortStudent[];
  onAdd: (p: { name: string; email: string }) => void;
}) {
  const [error, setError] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim().toLowerCase();
    if (!name) return setError("Enter the student's name.");
    if (!EMAIL.test(email)) return setError("Enter a valid email address.");
    if (existing.some((s) => s.email === email)) return setError("That email is already in this cohort.");
    onAdd({ name, email });
    setError("");
    e.currentTarget.reset();
    dialogRef.current?.close();
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="add-title" className={dialogClass} onClose={() => setError("")}>
      <h2 id="add-title" className="text-2xl">
        Add a student
      </h2>
      <p className="mt-2 text-muted">The cohort’s welcome email setting controls when the student receives their login.</p>
      <form onSubmit={submit} noValidate className="mt-7 space-y-5">
        <div>
          <label htmlFor="add-name" className="mb-2 block font-medium">
            Full name
          </label>
          <input id="add-name" name="name" autoComplete="off" className={input} />
        </div>
        <div>
          <label htmlFor="add-email" className="mb-2 block font-medium">
            Email
          </label>
          <input
            id="add-email"
            name="email"
            type="email"
            autoComplete="off"
            placeholder="name@example.com"
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? "add-error" : undefined}
            className={input}
          />
        </div>
        {error && (
          <p id="add-error" role="alert" className="text-[0.95rem] text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 pt-3">
          <Button type="button" variant="outline" onClick={() => dialogRef.current?.close()}>
            Cancel
          </Button>
          <Button type="submit">Add student</Button>
        </div>
      </form>
    </dialog>
  );
}

/* ---------------------------------------------------------------- Import CSV */

type Parsed = { people: { name: string; email: string }[]; skipped: number; error?: string };

/* Reads a CSV with an "email" column and an optional "name" column. Rows
   with a bad email, or one already in the cohort or the file, are skipped. */
function parseCsv(text: string, existing: Set<string>): Parsed {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return { people: [], skipped: 0, error: "The file is empty." };
  const cols = (line: string) => line.split(",").map((c) => c.trim().replace(/^"(.*)"$/, "$1"));
  const header = cols(lines[0]).map((h) => h.toLowerCase());
  const emailAt = header.findIndex((h) => h === "email" || h === "email address");
  const nameAt = header.findIndex((h) => h === "name" || h === "full name");
  if (emailAt === -1) return { people: [], skipped: 0, error: "The first row needs an “email” column." };

  const seen = new Set(existing);
  const people: Parsed["people"] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const row = cols(line);
    const email = (row[emailAt] ?? "").toLowerCase();
    if (!EMAIL.test(email) || seen.has(email)) {
      skipped++;
      continue;
    }
    seen.add(email);
    people.push({ email, name: (nameAt === -1 ? "" : row[nameAt]) || email.split("@")[0] });
  }
  return { people, skipped };
}

function ImportDialog({
  dialogRef,
  existing,
  onImport,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  existing: CohortStudent[];
  onImport: (people: { name: string; email: string }[]) => void;
}) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [fileName, setFileName] = useState("");

  async function read(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParsed(parseCsv(await file.text(), new Set(existing.map((s) => s.email))));
  }

  function reset() {
    setParsed(null);
    setFileName("");
  }

  const count = parsed?.people.length ?? 0;

  return (
    <dialog ref={dialogRef} aria-labelledby="import-title" className={dialogClass} onClose={reset}>
      <h2 id="import-title" className="text-2xl">
        Import students
      </h2>
      <p className="mt-2 leading-relaxed text-muted">
        A CSV file with an <span className="font-medium text-ink">email</span> column, and a{" "}
        <span className="font-medium text-ink">name</span> column if you have one. The cohort’s welcome email setting controls when logins are sent.
      </p>

      <label className="mt-7 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong px-6 py-8 text-center transition-colors hover:bg-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal">
        <input type="file" accept=".csv,text/csv" onChange={read} className="sr-only" />
        <span className="font-medium">{fileName || "Choose a CSV file"}</span>
        <span className="text-sm text-muted">{fileName ? "Choose a different file" : "Up to a few hundred rows"}</span>
      </label>

      {parsed && (
        <div role="status" className="mt-5">
          {parsed.error ? (
            <p className="text-danger">{parsed.error}</p>
          ) : (
            <>
              <p>
                <span className="font-medium">{count}</span> new {count === 1 ? "student" : "students"} to add
                {parsed.skipped > 0 && (
                  <span className="text-muted">
                    {" "}
                    · {parsed.skipped} skipped (invalid or already in the cohort)
                  </span>
                )}
              </p>
              {count > 0 && (
                <ul className="mt-3 max-h-40 divide-y divide-line overflow-y-auto rounded-xl border border-line text-sm">
                  {parsed.people.map((p) => (
                    <li key={p.email} className="flex justify-between gap-4 px-4 py-2.5">
                      <span className="truncate">{p.name}</span>
                      <span className="truncate text-muted">{p.email}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => dialogRef.current?.close()}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={count === 0}
          onClick={() => {
            if (!parsed) return;
            onImport(parsed.people);
            dialogRef.current?.close();
          }}
        >
          {count > 0 ? `Add ${count} ${count === 1 ? "student" : "students"}` : "Add students"}
        </Button>
      </div>
    </dialog>
  );
}

/* ---------------------------------------------------------------- Manage one */

function ManageDialog({
  dialogRef,
  student: s,
  limits,
  onSignOutDevice,
  onResendInvite,
  onRevoke,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  student: CohortStudent | null;
  limits: Limits;
  onSignOutDevice: (deviceId: string) => void;
  onResendInvite?: () => void;
  onRevoke: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <dialog ref={dialogRef} aria-labelledby="manage-title" className={dialogClass} onClose={() => setConfirming(false)}>
      {s && (
        <>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="manage-title" className="text-2xl">
                {s.name}
              </h2>
              <p className="mt-1 truncate text-muted">{s.email}</p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close"
              className="-mt-1 -mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-muted hover:bg-surface hover:text-ink"
            >
              ×
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
            <StatusChip student={s} />
            <span>
              {s.attended} of {limits.classesHeld} classes attended
            </span>
          </div>

          <section className="mt-8">
            <h3 className="text-lg">
              Devices <span className="font-sans text-base font-normal text-muted">· {s.devices.length} of {limits.maxDevices}</span>
            </h3>
            {s.devices.length === 0 ? (
              <p className="mt-3 text-muted">
                {s.status === "invited" ? "Not signed in yet." : "Not signed in on any device."}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                {s.devices.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate">{d.label}</p>
                      <p className="text-sm text-muted">Last seen {d.lastSeen}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSignOutDevice(d.id)}
                      className="shrink-0 text-[0.95rem] font-medium text-teal-deep hover:text-teal"
                    >
                      Sign out
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm text-muted">
              A third sign-in signs out their oldest device and alerts you.
            </p>
          </section>

          {s.captureAlerts.length > 0 && (
            <section className="mt-8">
              <h3 className="text-lg">Capture alerts</h3>
              <ul className="mt-3 space-y-2.5">
                {s.captureAlerts.map((a) => (
                  <li key={a.id} className="flex gap-3 rounded-xl bg-danger-soft px-5 py-3.5 text-danger">
                    <span className="mt-0.5 shrink-0">{Icons.videoOff}</span>
                    <span>
                      {a.what}
                      <span className="block text-sm opacity-80">{a.when}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="mt-9 border-t border-line pt-7">
            {confirming ? (
              <div role="alert">
                <p className="font-medium">Revoke {s.name.split(" ")[0]}&apos;s access?</p>
                <p className="mt-1.5 leading-relaxed text-muted">
                  They&apos;re signed out of every device now and can&apos;t sign in until you restore them.
                </p>
                <div className="mt-5 flex flex-wrap justify-end gap-3">
                  <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                  <Button type="button" variant="danger" onClick={onRevoke}>
                    Revoke access
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap justify-between gap-3">
                {s.status === "invited" && s.applicationId && onResendInvite ? (
                  <Button type="button" variant="outline" onClick={onResendInvite}>
                    Send a new login
                  </Button>
                ) : (
                  <span />
                )}
                {s.userId && (
                  <Button type="button" variant="danger" onClick={() => setConfirming(true)}>
                    Revoke access
                  </Button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
