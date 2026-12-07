"use client";

import { useActionState } from "react";
import { Icons } from "@/components/Icons";
import { Button, ButtonLink } from "@/components/ui";
import { acceptInvite, type InviteState } from "./actions";
import { MIN_PASSWORD } from "./rules";

const initialState: InviteState = { status: "idle" };

const label = "mb-3 block font-medium";
const input =
  "block h-14 w-full rounded-xl border border-line-strong bg-white px-5 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none aria-invalid:border-danger";

/* `note` says who invited them and as what. The teal panel says it on wide
   screens; below lg the panel is hidden, so the form says it instead. */
export function InviteForm({ token, email, name, note }: { token: string; email: string; name: string; note: string }) {
  const [state, formAction, pending] = useActionState(acceptInvite, initialState);

  if (state.status === "done") {
    return (
      <div role="status">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
          {Icons.check}
        </span>
        <h1 className="mt-6 text-4xl leading-tight font-semibold tracking-[-0.035em] md:text-5xl">You&apos;re all set</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">
          Sign in with {state.email} and your new password. We&apos;ll email you a 6-digit code to finish signing in.
        </p>
        <ButtonLink href="/sign-in" size="lg" arrow className="mt-10 w-full">
          Go to sign in
        </ButtonLink>
      </div>
    );
  }

  const errors = state.status === "error" ? state.errors : {};
  const field = (key: "name" | "password" | "confirm", hintId?: string) => {
    const error = errors[key];
    const describedBy = [error ? `${key}-error` : null, hintId].filter(Boolean).join(" ");
    return {
      "aria-invalid": error ? true : undefined,
      "aria-describedby": describedBy || undefined,
    };
  };
  const errorText = (key: "name" | "password" | "confirm") =>
    errors[key] && (
      <p id={`${key}-error`} className="mt-3 text-[0.95rem] text-danger">
        {errors[key]}
      </p>
    );

  return (
    <>
      <h1 className="text-4xl leading-tight font-semibold tracking-[-0.035em] md:text-5xl">Set up your account</h1>
      <p className="mt-4 text-lg text-muted">{email}</p>
      <p className="mt-1 text-muted lg:hidden">{note}</p>

      <form action={formAction} noValidate className="mt-10 space-y-7">
        <input type="hidden" name="token" value={token} />
        {/* For password managers: the account this password belongs to. */}
        <input type="hidden" name="username" autoComplete="username" value={email} />

        {errors.form && (
          <p role="alert" className="rounded-xl bg-danger-soft px-5 py-4 text-danger">
            {errors.form}
          </p>
        )}

        <div>
          <label htmlFor="name" className={label}>
            Full name
          </label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            required
            defaultValue={state.status === "error" ? state.name : name}
            className={input}
            {...field("name")}
          />
          {errorText("name")}
        </div>

        <div>
          <label htmlFor="password" className={label}>
            Create a password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            className={input}
            {...field("password", "password-hint")}
          />
          {errorText("password") || (
            <p id="password-hint" className="mt-3 text-[0.95rem] text-muted">
              At least {MIN_PASSWORD} characters.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="confirm" className={label}>
            Confirm password
          </label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            className={input}
            {...field("confirm")}
          />
          {errorText("confirm")}
        </div>

        <Button type="submit" size="lg" arrow disabled={pending} className="mt-2 w-full">
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </>
  );
}
