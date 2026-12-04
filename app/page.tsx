import { redirect } from "next/navigation";

// Until auth is in place, the root goes straight to the student dashboard.
export default function Home() {
  redirect("/dashboard");
}
