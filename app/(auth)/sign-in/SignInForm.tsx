"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { signIn, type SignInState } from "./actions";

const initialState: SignInState = { step: "email" };

const label = "mb-3 block font-medium";
const input =
  "block h-14 w-full rounded-xl border border-line-strong bg-white px-5 text-base placeholder:text-muted-2 focus:border-teal focus:outline-none aria-invalid:border-danger";

const subtitles: Record<SignInState["step"], string> = {
  email: "Sign in to Regal Cyber Academy.",
  password: "Enter your password to continue.",
  code: "We sent a 6-digit code to your email.",
};

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const error = state.error;
  const errorId = "sign-in-error";
  const errorProps = error ? { "aria-invalid": true, "aria-describedby": errorId } : {};

  return (
    <>
      <h1 className="text-4xl md:text-5xl">Welcome back</h1>
      <p className="mt-4 text-lg text-muted">{subtitles[state.step]}</p>

      {/* key: each step mounts fresh, so its field takes focus. */}
      <form key={state.step} action={formAction} className="mt-10" noValidate>
        {state.step === "email" ? (
          <div>
            <label htmlFor="email" className={label}>
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              defaultValue={state.email}
              required
              autoFocus={Boolean(state.email)}
              className={input}
              {...errorProps}
            />
          </div>
        ) : (
          <>
            {/* The email, shown with a way back; also sent with the form, and
                read by password managers. */}
            <input type="hidden" name="email" value={state.email} />
            <div className="flex items-center justify-between gap-4 rounded-xl bg-surface px-5 py-3.5">
              <span className="min-w-0 truncate">{state.email}</span>
              <button
                type="submit"
                name="intent"
                value="back"
                formNoValidate
                className="shrink-0 text-sm font-medium text-teal-deep hover:text-teal"
              >
                Change
              </button>
            </div>

            {state.step === "password" ? (
              <div className="mt-6">
                <label htmlFor="password" className={label}>
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                  className={input}
                  {...errorProps}
                />
                {!state.staff && (
                  <p className="mt-3 text-sm text-muted">The password in your welcome email from the academy.</p>
                )}
              </div>
            ) : (
              <div className="mt-6">
                <label htmlFor="code" className={label}>
                  Sign-in code
                </label>
                <input
                  id="code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="000000"
                  required
                  autoFocus
                  className={`${input} font-mono tracking-[0.3em]`}
                  {...errorProps}
                />
              </div>
            )}
          </>
        )}

        {error && (
          <p id={errorId} role="alert" className="mt-3 text-[0.95rem] text-danger">
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          arrow
          loading={pending}
          loadingText={state.step === "code" ? "Signing in" : state.step === "password" && state.staff ? "Sending code" : "Checking"}
          className="mt-8 w-full"
        >
          {state.step === "code" ? "Sign in" : "Continue"}
        </Button>
      </form>
    </>
  );
}
