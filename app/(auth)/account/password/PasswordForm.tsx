"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { changePassword, type PasswordState } from "./actions";

const label = "mb-3 block font-medium";
const input =
  "block h-14 w-full rounded-xl border border-line-strong bg-white px-5 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none aria-invalid:border-danger";

export function PasswordForm({ min, firstTime }: { min: number; firstTime: boolean }) {
  const [state, formAction, pending] = useActionState(changePassword, {} as PasswordState);
  const invalid = state.error ? { "aria-invalid": true, "aria-describedby": "password-error" } : {};
  return (
    <>
      <h1 className="text-4xl md:text-5xl">{firstTime ? "Choose your password" : "Change your password"}</h1>
      <p className="mt-4 text-lg text-muted">
        {firstTime ? "Replace the one from your welcome email with your own. " : ""}At least {min} characters.
      </p>
      <form action={formAction} noValidate className="mt-10 space-y-7">
        <div>
          <label htmlFor="password" className={label}>
            New password
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" required autoFocus className={input} {...invalid} />
        </div>
        <div>
          <label htmlFor="confirm" className={label}>
            Type it again
          </label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={input} {...invalid} />
        </div>
        {state.error && (
          <p id="password-error" role="alert" className="text-[0.95rem] text-danger">
            {state.error}
          </p>
        )}
        <Button type="submit" size="lg" arrow disabled={pending} className="w-full">
          Save password
        </Button>
      </form>
    </>
  );
}
