import "server-only";

/* Sends email through Resend's HTTP API, like the marketing site
   (regal-landing/lib/mail.ts), with the same env:

     RESEND_API_KEY   API key from resend.com
     MAIL_FROM        verified sender, e.g. "Regal Cyber Academy <no-reply@yourdomain.com>"

   Returns false when no key is set, so the caller can show what would have
   been sent instead (development). */
export async function sendMail({ to, subject, text }: { to: string; subject: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[mail:dev] to=${to} subject="${subject}"\n${text}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "Regal Cyber Academy <onboarding@resend.dev>",
      to: [to],
      subject,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Mail send failed: ${res.status} ${await res.text()}`);
  return true;
}

export function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
