import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { AuthSplit } from "../../AuthSplit";
import { PasswordForm } from "./PasswordForm";

export const metadata: Metadata = { title: "Your password" };

/* Students land here after their first sign-in with the password from their
   welcome email (must_change_password on the marketing site's enrollment).
   Anyone signed in can also change their password here. */
export default function PasswordPage() {
  return (
    <AuthSplit
      eyebrow="Your account"
      headline={
        <>
          One last step before <span className="text-teal">class</span>.
        </>
      }
      body="Your password is yours alone. Don't share it: the academy allows two devices per student."
    >
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Form />
      </Suspense>
    </AuthSplit>
  );
}

async function Form() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  let firstTime = false;
  if (viewer.role === "student") {
    const { data } = await adminClient()
      .from("enrollments")
      .select("must_change_password")
      .eq("username", viewer.email)
      .not("paid_at", "is", null)
      .order("paid_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    firstTime = Boolean(data?.must_change_password);
  }
  return <PasswordForm min={viewer.role === "student" ? 10 : 12} firstTime={firstTime} />;
}
