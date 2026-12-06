"use server";

import { liveClass, student } from "@/lib/mock";

export type FeedbackState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "sent"; anonymous: boolean };

const PACES = ["too-slow", "about-right", "too-fast"] as const;
const MAX_TEXT = 2000;

/* Saves a student's feedback on a class. A rating is required; everything
   else is optional. With "Send without my name" the student's identity is
   dropped before it is stored, so staff only ever see it as anonymous. */
export async function sendFeedback(_prev: FeedbackState, form: FormData): Promise<FeedbackState> {
  const rating = Number(form.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { status: "error", message: "Pick an overall rating from 1 to 5 stars." };
  }

  const paceRaw = form.get("pace");
  const pace = PACES.find((p) => p === paceRaw) ?? null;
  const helped = String(form.get("helped") ?? "").trim().slice(0, MAX_TEXT);
  const unclear = String(form.get("unclear") ?? "").trim().slice(0, MAX_TEXT);
  const anonymous = form.get("anonymous") === "on";

  const feedback = {
    week: liveClass.week,
    cohort: student.cohort,
    student: anonymous ? null : student.email,
    rating,
    pace,
    helped: helped || null,
    unclear: unclear || null,
    sentAt: new Date().toISOString(),
  };

  // TODO(data layer): insert `feedback` into class_feedback. To allow one reply
  // per student per class without unmasking anonymous ones, record that the
  // student has replied in a separate table (student, class) that staff
  // screens never join to the feedback rows.
  void feedback;

  return { status: "sent", anonymous };
}
