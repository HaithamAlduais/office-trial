// What the route tests share: a store of their own, and a request from a made-up person (or from nobody).
// Import this file first: it points the store at a new file before any route is used.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SESSION_COOKIE, sessionValue } from "../lib/session.ts";

process.env.INBOX_FILE = join(mkdtempSync(join(tmpdir(), "inbox-test-")), "inbox.json");

export type Who = "maya" | "karim" | "lena" | null;

/** A request to the product, from a made-up person (by id) or from nobody, with a JSON body when one is given. */
export function asked(path: string, who: Who, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Request {
  const headers: Record<string, string> = { ...init.headers };
  if (who) headers.cookie = `${SESSION_COOKIE}=${encodeURIComponent(sessionValue(who) ?? "")}`;
  if (init.body !== undefined) headers["content-type"] ??= "application/json";
  return new Request(`http://localhost${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers,
    body: init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
  });
}

/** The second argument Next gives a route with [id] in its path. */
export const withId = (id: string) => ({ params: Promise.resolve({ id }) });
