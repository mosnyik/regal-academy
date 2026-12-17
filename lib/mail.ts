import "server-only";

/* Never print recipient data, credentials or email contents in logs. */
export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }, idempotencyKey?: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || process.env.MAIL_DRY_RUN === "1") {
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${key}`,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "Regal Cyber Academy <onboarding@resend.dev>",
      to: [to],
      subject,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Mail send failed: ${res.status}`);
  return true;
}

export function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
