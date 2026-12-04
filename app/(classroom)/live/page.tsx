import type { Metadata } from "next";
import { liveChat, liveClass, student } from "@/lib/mock";
import { LiveClassroom } from "./LiveClassroom";

export const metadata: Metadata = { title: "Live class" };

/* Full-screen classroom, outside the student sidebar layout.
   Video, chat and reactions are mocked until the live backend is chosen. */
export default function LivePage() {
  return (
    <LiveClassroom
      liveClass={liveClass}
      initialChat={liveChat}
      viewer={{ name: student.name, email: student.email }}
    />
  );
}
