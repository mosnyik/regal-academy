"use server";

import { requireStudent } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type FeedbackState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "sent"; anonymous: boolean };

const PACES = ["too-slow", "about-right", "too-fast"] as const;
const MAX_TEXT = 2000;

/* Saves a student's feedback on a class, once per student per class. A
   rating is required; everything else is optional. With "Send without my
   name" the feedback row has no user; only a separate receipt (never joined
   to the feedback on staff screens) records that the student replied. */
export async function sendFeedback(_prev: FeedbackState, form: FormData): Promise<FeedbackState> {
  const me = await requireStudent();

  const rating = Number(form.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { status: "error", message: "Pick an overall rating from 1 to 5 stars." };
  }

  const sessionId = String(form.get("session") ?? "");
  const paceRaw = form.get("pace");
  const pace = PACES.find((p) => p === paceRaw) ?? null;
  const helped = String(form.get("helped") ?? "").trim().slice(0, MAX_TEXT);
  const unclear = String(form.get("unclear") ?? "").trim().slice(0, MAX_TEXT);
  const anonymous = form.get("anonymous") === "on";

  const supabase = await createClient();
  // The receipt first: its primary key allows one reply per class.
  const { error: receiptError } = await supabase.from("feedback_receipts").insert({ session_id: sessionId, user_id: me.id });
  if (receiptError) {
    return {
      status: "error",
      message:
        receiptError.code === "23505"
          ? "You've already sent feedback on this class. Thank you."
          : "Your feedback wasn't saved. Try again.",
    };
  }

  const { error } = await supabase.from("class_feedback").insert({
    session_id: sessionId,
    user_id: anonymous ? null : me.id,
    rating,
    pace,
    helped: helped || null,
    unclear: unclear || null,
  });
  if (error) {
    await supabase.from("feedback_receipts").delete().eq("session_id", sessionId).eq("user_id", me.id);
    return { status: "error", message: "Your feedback wasn't saved. Try again." };
  }

  return { status: "sent", anonymous };
}
