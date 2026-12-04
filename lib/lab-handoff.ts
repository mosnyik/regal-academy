import { createHmac, randomUUID } from "node:crypto";

/* Signed handoff to Regal Lab (see the architecture doc, "Lab access").
   The platform mints a short-lived JWT (HS256, 60 seconds, unique jti) holding
   the student's identity, signed with a key shared only with the lab. The lab
   verifies the signature, audience and expiry, refuses a jti it has already
   seen, then finds or creates the account and logs the student in.

   Server only: never import this from a client component. */

const TOKEN_LIFETIME_SECONDS = 60;

export type LabConfig = { ssoUrl: string; signingKey: string };

/* REGAL_LAB_SSO_URL: the lab's endpoint that accepts ?token=
   REGAL_LAB_SIGNING_KEY: shared secret, at least 32 characters. */
export function labConfig(): LabConfig | null {
  const ssoUrl = process.env.REGAL_LAB_SSO_URL;
  const signingKey = process.env.REGAL_LAB_SIGNING_KEY;
  if (!ssoUrl || !signingKey || signingKey.length < 32) return null;
  return { ssoUrl, signingKey };
}

const base64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

export function mintLabToken(
  student: { email: string; name: string; cohort: string },
  signingKey: string,
  extra: Record<string, unknown> = {},
) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    iss: "regal-academy",
    aud: "regal-lab",
    sub: student.email,
    email: student.email,
    name: student.name,
    cohort: student.cohort,
    iat: now,
    exp: now + TOKEN_LIFETIME_SECONDS,
    jti: randomUUID(),
    ...extra,
  };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const signature = createHmac("sha256", signingKey).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}
