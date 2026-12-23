import "server-only";
import { appUrl, sendMail } from "@/lib/mail";
import { hashPassword } from "@/lib/password";
import { adminClient } from "@/lib/supabase/admin";

export function welcomeConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.MAIL_FROM?.trim()
    && process.env.MAIL_DRY_RUN !== "1" && /^https:\/\//.test(appUrl()));
}

function installmentDate(paidAt: string, scheduled?: string | null) {
  const date = new Date(scheduled ? scheduled + "T12:00:00Z" : paidAt);
  if (!scheduled) date.setUTCDate(date.getUTCDate() + 42);
  return date.toLocaleDateString("en-US", { dateStyle: "long", timeZone: scheduled ? "UTC" : "America/New_York" });
}

type Cohort = { name: string; starts_on: string };

export async function deliverWelcome(cohort: Cohort, id: string, password: string, resend = false) {
  const db = adminClient();
  const { data: row, error } = await db.from("enrollments")
    .select("full_name, username, amount_paid, payment_plan, payment_status, balance_due, paid_at, second_payment_on, login_sent_at, login_email_attempts")
    .eq("id", id).eq("cohort", cohort.name).not("paid_at", "is", null).maybeSingle();
  if (error) throw error;
  if (!row?.username || (!resend && row.login_sent_at)) return "skipped";
  const { data: claim, error: lockError } = await db.rpc("claim_welcome_email", {
    student_id: id, cohort_name: cohort.name, new_hash: await hashPassword(password),
    previous_send: resend ? row.login_sent_at : null,
  });
  if (lockError) throw lockError;
  if (!claim) return "skipped";

  const usd = (amount: number) => Number(amount).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const first = row.payment_plan === "plan" && row.payment_status === "instalment-1-paid";
  const payment = row.amount_paid == null ? "" : first
    ? `Payment: ${usd(row.amount_paid)} (payment plan, instalment 1 of 2). Your second payment of ${usd(row.balance_due ?? row.amount_paid)} is scheduled for ${installmentDate(row.paid_at, row.second_payment_on)}.\n`
    : `Payment: ${usd(row.amount_paid)} (paid in full).\n`;
  const starts = new Date(cohort.starts_on + "T12:00:00Z").toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  const text = `Welcome to Regal Cyber Academy, ${row.full_name.split(" ")[0]}!

Your place in the ${cohort.name} is confirmed.
${payment}Training starts: ${starts}
Program: 12 weeks, live online

Your academy login
Website: ${appUrl()}/sign-in
Username: ${row.username}
Temporary password: ${password}

Choose a new password the first time you sign in. Keep this email private and delete it after you change your password.

Questions? Write to admin@regalcyberacademy.com.
See you in class,
Regal Cyber Academy`;

  let sent = false;
  const gate = await db.from("welcome_email_controls").select("enabled").eq("cohort", cohort.name).maybeSingle();
  const allowed = !gate.error && gate.data?.enabled && welcomeConfigured();
  if (allowed) {
    try {
      sent = await sendMail({
        to: row.username, subject: `You're enrolled: ${cohort.name}, your academy login`, text,
      }, "welcome-" + claim);
    } catch {
      // Do not persist email bodies or errors containing credentials.
    }
  }
  const failure = allowed && !sent;
  const { error: saveError } = await db.from("enrollments").update({
    login_claim_id: null, login_claimed_at: null,
    login_email_attempts: row.login_email_attempts + (failure ? 1 : 0),
    login_email_error: failure ? "Welcome email could not be sent." : null,
    ...(sent ? { login_sent_at: new Date().toISOString() } : {}),
  }).eq("id", id).eq("login_claim_id", claim).select("id").single();
  if (saveError) throw saveError;
  return sent ? "sent" : failure ? "failed" : "skipped";
}
