"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button, Chip, PageHeader } from "@/components/ui";
import type { TeamMember } from "@/lib/mock";
import { roleLabels, type StaffRole } from "@/lib/roles";

type Row = TeamMember & { invited?: boolean };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/* The owner can give these roles. There is one owner. */
const assignable: StaffRole[] = ["instructor", "admin"];

/* Everything here changes local state only.
   TODO(data layer): each action becomes a server action, checked for the
   owner role, that writes users and audit_log and sends the email. A changed
   role or a removal takes effect at the member's next request. */
export function TeamAdmin({ initialMembers, me }: { initialMembers: TeamMember[]; me: string }) {
  const [members, setMembers] = useState<Row[]>(initialMembers);
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState<Row | null>(null);
  const [inviteError, setInviteError] = useState("");
  const inviteRef = useRef<HTMLDialogElement>(null);
  const removeRef = useRef<HTMLDialogElement>(null);

  function changeRole(m: Row, role: StaffRole) {
    setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, role } : x)));
    setNotice(`${m.name} is now ${role === "admin" ? "an Admin" : "an Instructor"}.`);
  }

  function askRemove(m: Row) {
    setRemoving(m);
    removeRef.current?.showModal();
  }

  function remove() {
    if (!removing) return;
    setMembers((list) => list.filter((x) => x.id !== removing.id));
    setNotice(
      removing.invited
        ? `Invitation to ${removing.email} cancelled.`
        : `${removing.name} no longer has staff access and has been signed out.`,
    );
    removeRef.current?.close();
  }

  function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim().toLowerCase();
    const role = String(form.get("role")) as StaffRole;
    if (!name) return setInviteError("Enter their name.");
    if (!EMAIL.test(email)) return setInviteError("Enter a valid email address.");
    if (members.some((m) => m.email === email)) return setInviteError("That email is already on the team.");
    if (!assignable.includes(role)) return setInviteError("Choose a role.");
    setMembers((list) => [
      ...list,
      { id: `invite-${Date.now()}`, name, email, role, lastActive: "Invite sent", invited: true },
    ]);
    setNotice(`Invitation sent to ${email}. The link works for 7 days.`);
    setInviteError("");
    e.currentTarget.reset();
    inviteRef.current?.close();
  }

  return (
    <>
      <PageHeader
        eyebrow="Owner"
        title="Team and roles"
        aside={<Button onClick={() => inviteRef.current?.showModal()}>Invite member</Button>}
      />

      <p role="status" className="mt-6 text-teal-deep empty:hidden">
        {notice}
      </p>

      {/* md and up: a table */}
      <table className="mt-10 hidden w-full border-separate border-spacing-0 text-left md:table">
        <caption className="sr-only">Staff members</caption>
        <thead>
          <tr className="text-muted">
            <th scope="col" className="border-b border-line-strong pb-4 font-normal">
              Member
            </th>
            <th scope="col" className="w-48 border-b border-line-strong pb-4 font-normal lg:w-64">
              Role
            </th>
            <th scope="col" className="w-40 border-b border-line-strong pb-4 font-normal lg:w-52">
              Last active
            </th>
            <th scope="col" className="w-24 border-b border-line-strong pb-4 font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => {
            const td = "border-b border-line py-5 pr-4 align-middle";
            return (
              <tr key={m.id}>
                <td className={td}>
                  <span className="block font-medium">
                    {m.name}
                    {m.email === me && " (you)"}
                  </span>
                  <span className="mt-0.5 block text-[0.95rem] text-muted">{m.email}</span>
                </td>
                <td className={td}>
                  <RoleControl member={m} me={me} onChange={changeRole} />
                </td>
                <td className={`${td} text-muted`}>
                  {m.invited ? <Chip tone="teal">Invite sent</Chip> : m.lastActive}
                </td>
                <td className={`${td} pr-0 text-right`}>
                  <RemoveButton member={m} me={me} onClick={askRemove} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Phones: a list */}
      <ul className="mt-8 divide-y divide-line border-y border-line md:hidden">
        {members.map((m) => (
          <li key={m.id} className="py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium">
                  {m.name}
                  {m.email === me && " (you)"}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted">{m.email}</p>
              </div>
              <RemoveButton member={m} me={me} onClick={askRemove} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-4">
              <RoleControl member={m} me={me} onChange={changeRole} />
              <span className="text-sm text-muted">
                {m.invited ? <Chip tone="teal">Invite sent</Chip> : m.lastActive}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <dialog
        ref={inviteRef}
        aria-labelledby="invite-title"
        onClose={() => setInviteError("")}
        className="m-auto w-[min(100%-2rem,520px)] rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9"
      >
        <h2 id="invite-title" className="text-2xl">
          Invite a team member
        </h2>
        <p className="mt-2 leading-relaxed text-muted">
          They get an email with a link to set their own password. The link works once, for 7 days.
        </p>
        <form onSubmit={invite} onInput={() => setInviteError("")} noValidate className="mt-7 space-y-5">
          <div>
            <label htmlFor="invite-name" className="mb-2 block font-medium">
              Full name
            </label>
            <input id="invite-name" name="name" autoComplete="off" className={input} />
          </div>
          <div>
            <label htmlFor="invite-email" className="mb-2 block font-medium">
              Email
            </label>
            <input
              id="invite-email"
              name="email"
              type="email"
              autoComplete="off"
              placeholder="name@example.com"
              aria-invalid={Boolean(inviteError) || undefined}
              aria-describedby={inviteError ? "invite-error" : undefined}
              className={input}
            />
          </div>
          <fieldset>
            <legend className="mb-2 font-medium">Role</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {assignable.map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer gap-3 rounded-xl border border-line-strong px-4 py-3.5 has-[:checked]:border-ink has-[:checked]:bg-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal"
                >
                  <input type="radio" name="role" value={r} defaultChecked={r === "instructor"} className="mt-1 size-4 accent-teal" />
                  <span>
                    <span className="block font-medium">{roleLabels[r]}</span>
                    <span className="block text-sm text-muted">
                      {r === "instructor" ? "Teaches and records classes" : "Also runs classes, students and recordings"}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {inviteError && (
            <p id="invite-error" role="alert" className="text-[0.95rem] text-danger">
              {inviteError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3 pt-3">
            <Button type="button" variant="outline" onClick={() => inviteRef.current?.close()}>
              Cancel
            </Button>
            <Button type="submit">Send invitation</Button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={removeRef}
        aria-labelledby="remove-title"
        className="m-auto w-[min(100%-2rem,460px)] rounded-2xl bg-white p-7 text-ink backdrop:bg-ink/60 sm:p-9"
      >
        {removing && (
          <>
            <h2 id="remove-title" className="text-2xl">
              {removing.invited ? "Cancel this invitation?" : `Remove ${removing.name}?`}
            </h2>
            <p className="mt-3 leading-relaxed text-muted">
              {removing.invited
                ? `The link sent to ${removing.email} stops working.`
                : "They're signed out now and can't sign in or reset their password. Classes they teach keep their history."}
            </p>
            <form method="dialog" className="mt-8 flex flex-wrap justify-end gap-3">
              <Button type="submit" variant="outline">
                Keep
              </Button>
              <Button type="button" variant="danger" onClick={remove}>
                {removing.invited ? "Cancel invitation" : "Remove"}
              </Button>
            </form>
          </>
        )}
      </dialog>
    </>
  );
}

const input =
  "block h-12 w-full rounded-xl border border-line-strong bg-white px-4 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none aria-invalid:border-danger";

/* The owner's own row, and the owner role, can't be changed here. */
function RoleControl({ member: m, me, onChange }: { member: Row; me: string; onChange: (m: Row, r: StaffRole) => void }) {
  if (m.role === "owner" || m.email === me) return <span>{roleLabels[m.role]}</span>;
  return (
    <>
      <label htmlFor={`role-${m.id}`} className="sr-only">
        Role for {m.name}
      </label>
      <select
        id={`role-${m.id}`}
        value={m.role}
        onChange={(e) => onChange(m, e.target.value as StaffRole)}
        className="h-11 w-40 rounded-xl border border-line-strong bg-white px-4 focus:border-teal focus:outline-none"
      >
        {assignable.map((r) => (
          <option key={r} value={r}>
            {roleLabels[r]}
          </option>
        ))}
      </select>
    </>
  );
}

function RemoveButton({ member: m, me, onClick }: { member: Row; me: string; onClick: (m: Row) => void }) {
  if (m.role === "owner" || m.email === me) return null;
  return (
    <button
      type="button"
      onClick={() => onClick(m)}
      aria-label={m.invited ? `Cancel invitation to ${m.email}` : `Remove ${m.name}`}
      className="shrink-0 font-medium text-muted hover:text-danger"
    >
      {m.invited ? "Cancel" : "Remove"}
    </button>
  );
}
