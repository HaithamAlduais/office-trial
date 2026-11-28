// The routes' few shared answers.
import type { Person } from "./people.ts";

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** Not signed in: 401. Signed in, but not allowed: 403. */
export function refuse(who: Person | null): Response {
  return who ? json({ error: "refused" }, 403) : json({ error: "sign_in" }, 401);
}

/** A request's JSON body as an object, or null. A change must say it is JSON: a form posted from another site cannot. */
export async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return null;
  try {
    const body: unknown = await request.json();
    return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
