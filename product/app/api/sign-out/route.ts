// POST /api/sign-out — the made-up sign-in's cookie, taken away.
import { signOutCookie } from "../../../lib/session.ts";
import { bodyOf, json } from "../../../lib/http.ts";

export async function POST(request: Request): Promise<Response> {
  if (!(await bodyOf(request))) return json({ error: "json_only" }, 415);
  return json({ person: null }, 200, { "set-cookie": signOutCookie(request) });
}
