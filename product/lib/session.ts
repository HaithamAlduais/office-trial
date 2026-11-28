// The made-up sign-in's cookie: «<person>.<signature>», signed with HMAC-SHA256. Its key comes from the environment
// (SESSION_SECRET, at least 32 characters). A local run without one gets a random key for the life of its process; a
// production run without one signs nobody in.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { personById, type Person } from "./people.ts";

export const SESSION_COOKIE = "inbox_session";
const DAY_SECONDS = 60 * 60 * 24;

function signingKey(): Buffer | null {
  const given = process.env.SESSION_SECRET;
  if (given && given.length >= 32) return Buffer.from(given);
  if (process.env.NODE_ENV === "production") return null;
  const shared = globalThis as { __inboxLocalKey?: Buffer };
  shared.__inboxLocalKey ??= randomBytes(32);
  return shared.__inboxLocalKey;
}

const signatureOf = (id: string, key: Buffer) => createHmac("sha256", key).update(id).digest("base64url");

/** The cookie's value for a person, or null when there is no key to sign with. */
export function sessionValue(personId: string): string | null {
  const key = signingKey();
  return key ? `${personId}.${signatureOf(personId, key)}` : null;
}

/** The person a cookie's value names, when its signature is right; else null. */
export function personFromValue(value: string | null | undefined): Person | null {
  if (!value) return null;
  const at = value.lastIndexOf(".");
  if (at <= 0) return null;
  const key = signingKey();
  if (!key) return null;
  const id = value.slice(0, at);
  const want = Buffer.from(signatureOf(id, key));
  const got = Buffer.from(value.slice(at + 1));
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return personById(id);
}

/** One cookie's value from a request's Cookie header. */
export function cookieOf(request: Request, name: string): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Who sent this request, by its signed cookie. */
export const personOf = (request: Request): Person | null => personFromValue(cookieOf(request, SESSION_COOKIE));

function secure(request: Request): string {
  const https = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return https ? "; Secure" : "";
}

/** The Set-Cookie line that signs a person in. */
export const signInCookie = (value: string, request: Request) =>
  `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAY_SECONDS}${secure(request)}`;

/** The Set-Cookie line that signs out. */
export const signOutCookie = (request: Request) => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(request)}`;
