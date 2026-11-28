// POST /api/sign-in — the made-up sign-in: one of three made-up people, by id. It sets a signed cookie.
import { personById } from "../../../lib/people.ts";
import { sessionValue, signInCookie } from "../../../lib/session.ts";
import { bodyOf, json } from "../../../lib/http.ts";

export async function POST(request: Request): Promise<Response> {
  const body = await bodyOf(request);
  const person = personById(body?.person);
  if (!person) return json({ error: "unknown_person" }, 400);
  const value = sessionValue(person.id);
  if (!value) return json({ error: "no_signing_key" }, 503);
  return json({ person: { id: person.id, role: person.role } }, 200, { "set-cookie": signInCookie(value, request) });
}
