import type { Metadata } from "next";
import { liveClass, teaching } from "@/lib/mock";
import { TeachingRoom } from "./TeachingRoom";

export const metadata: Metadata = { title: "Teaching live" };

/* The instructor's live room, full screen like the student classroom.
   TODO(auth): staff only; refuse students once sessions exist. */
export default function TeachingPage() {
  return <TeachingRoom liveClass={liveClass} teaching={teaching} instructor={liveClass.instructor} />;
}
