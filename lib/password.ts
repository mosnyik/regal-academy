import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/* Student passwords, in the same format as the marketing site
   (regal-landing/lib/password.ts), which creates them when a payment is
   confirmed and stores the hash in its enrollments table:

     scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>   (64-byte key)

   Both apps must keep this format in step. */

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = scryptSync(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
