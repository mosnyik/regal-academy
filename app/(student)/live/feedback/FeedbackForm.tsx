"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Icons } from "@/components/Icons";
import { ButtonLink, buttonClass } from "@/components/ui";
import { sendFeedback, type FeedbackState } from "./actions";

const ratingLabels = ["Poor", "Not great", "Okay", "Really good", "Excellent"];

const paces = [
  { value: "too-slow", label: "Too slow" },
  { value: "about-right", label: "About right" },
  { value: "too-fast", label: "Too fast" },
];

const initialState: FeedbackState = { status: "idle" };

export function FeedbackForm({
  sessionId,
  instructor,
  firstName,
}: {
  sessionId: string;
  instructor: string;
  firstName: string;
}) {
  const [state, formAction, pending] = useActionState(sendFeedback, initialState);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [pace, setPace] = useState("");
  const shown = hover || rating;

  if (state.status === "sent") {
    return (
      <div role="status" className="mt-12 max-w-[640px] rounded-xl bg-surface px-7 py-8 sm:px-10 sm:py-10">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-teal text-white" aria-hidden="true">
          {Icons.check}
        </span>
        <h2 className="mt-5 text-2xl">Thanks{state.anonymous ? "" : `, ${firstName}`}.</h2>
        <p className="mt-3 leading-relaxed text-muted">
          {instructor} will read this before next class
          {state.anonymous ? ". It was sent without your name." : "."}
        </p>
        <ButtonLink href="/dashboard" className="mt-7" arrow>
          Back to dashboard
        </ButtonLink>
      </div>
    );
  }

  /* On phones the form fills the space left on screen and the two text
     boxes share whatever height remains, so nothing needs scrolling. From sm
     up it lays out as in the mockup. */
  const label = "mb-2 block font-medium compact:mb-1.5 compact:text-[0.95rem] sm:mb-4";
  const textBlock = "flex flex-1 flex-col sm:flex-none";
  const textarea =
    "block min-h-[4.75rem] w-full flex-1 resize-none compact:min-h-[4rem] compact:py-2.5 compact:leading-snug rounded-xl border border-line-strong px-4 py-3 leading-relaxed placeholder:text-muted-2 focus:border-teal focus:outline-none sm:min-h-[120px] sm:flex-none sm:resize-y sm:px-5 sm:py-4";

  return (
    <form
      action={formAction}
      className="mt-5 flex max-w-[760px] flex-1 flex-col gap-4 compact:mt-3 compact:gap-2 sm:mt-12 sm:block sm:flex-none sm:space-y-12"
    >
      <input type="hidden" name="session" value={sessionId} />
      {/* Overall rating: radios styled as stars, so arrow keys work. */}
      {/* On short phones the legend floats left so the stars sit beside it. */}
      <fieldset>
        <legend className={`${label} compact:float-left compact:mr-3 compact:mb-0 compact:leading-10`}>Overall</legend>
        <div className="flex items-center gap-2 sm:gap-3" onMouseLeave={() => setHover(0)}>
          {ratingLabels.map((text, i) => {
            const value = i + 1;
            const lit = value <= shown;
            return (
              <label
                key={value}
                onMouseEnter={() => setHover(value)}
                className={
                  "relative inline-flex size-11 shrink-0 cursor-pointer compact:size-10 items-center justify-center rounded-xl border transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal sm:size-[60px] " +
                  (lit
                    ? "border-star-line bg-star-soft text-star [&_path]:fill-current"
                    : "border-line-strong text-muted-2 hover:border-star-line")
                }
              >
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  className="sr-only"
                  required
                />
                <span className="sr-only">
                  {value} {value === 1 ? "star" : "stars"}, {text}
                </span>
                {Icons.star}
              </label>
            );
          })}
          <span className="ml-1 text-sm text-muted compact:hidden sm:hidden" aria-hidden="true">
            {shown ? ratingLabels[shown - 1] : ""}
          </span>
        </div>
        <p className="mt-4 hidden h-6 text-muted sm:block" aria-hidden="true">
          {shown ? ratingLabels[shown - 1] : ""}
        </p>
      </fieldset>

      <fieldset>
        <legend className={label}>How was the pace?</legend>
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {paces.map((p) => (
            <label
              key={p.value}
              className={
                "inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-[0.95rem] transition-colors compact:h-9 max-[379px]:px-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal sm:h-14 sm:px-7 " +
                (pace === p.value ? "border-teal bg-teal-soft text-teal-deep" : "border-line-strong hover:bg-surface")
              }
            >
              <input
                type="radio"
                name="pace"
                value={p.value}
                checked={pace === p.value}
                onChange={() => setPace(p.value)}
                className="sr-only"
              />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={textBlock}>
        <label htmlFor="helped" className={label}>
          What helped most?
        </label>
        <textarea
          id="helped"
          name="helped"
          maxLength={2000}
          rows={1}
          placeholder="A slide, an example, a question someone asked"
          className={textarea}
        />
      </div>

      <div className={textBlock}>
        <label htmlFor="unclear" className={label}>
          Anything still unclear?
        </label>
        <textarea
          id="unclear"
          name="unclear"
          maxLength={2000}
          rows={1}
          placeholder={`${instructor} can pick it up at the start of next class`}
          className={textarea}
        />
      </div>

      {state.status === "error" && (
        <p role="alert" className="shrink-0 text-danger">
          {state.message}
        </p>
      )}

      {/* Short phones: the checkbox and a shorter Send share one row, and
          "Skip" moves up beside the eyebrow (see page.tsx). */}
      <div className="mt-3 flex shrink-0 flex-col gap-4 compact:mt-2.5 compact:flex-row compact:items-center compact:justify-between compact:gap-3 sm:mt-0 sm:block sm:space-y-12">
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" name="anonymous" className="size-5 shrink-0 accent-teal" />
          Send without my name
        </label>

        <div className="flex flex-wrap items-center gap-6">
          <button
            type="submit"
            disabled={pending || rating === 0}
            className={buttonClass("primary", "lg", "h-12 px-7 compact:h-11 compact:px-6 sm:h-14 sm:px-8")}
          >
            {pending ? (
              "Sending…"
            ) : (
              <span>
                Send<span className="compact:hidden"> feedback</span>
              </span>
            )}
          </button>
          <Link href="/dashboard" className="text-muted hover:text-ink compact:hidden">
            Skip for now
          </Link>
        </div>
      </div>
    </form>
  );
}
