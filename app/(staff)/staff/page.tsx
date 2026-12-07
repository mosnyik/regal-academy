import { redirect } from "next/navigation";

// The staff area opens on Classes.
export default function StaffHome() {
  redirect("/staff/classes");
}
