// POST /api/feedback — send feedback (rule 1: anyone). GET /api/feedback — the list (rule 2: a member or an admin).
import { personOf } from "../../../lib/session.ts";
import { mayRead, maySend } from "../../../lib/rules.ts";
import { store } from "../../../lib/store.ts";
import { feedbackFrom } from "../../../lib/feedback.ts";
import { bodyOf, json, refuse } from "../../../lib/http.ts";

export async function POST(request: Request): Promise<Response> {
  const who = personOf(request);
  if (!maySend(who)) return refuse(who);
  const made = feedbackFrom(await bodyOf(request), who);
  if ("problem" in made) return json({ error: "invalid", field: made.problem }, 400);
  await store().add(made);
  return json({ id: made.id }, 201);
}

export async function GET(request: Request): Promise<Response> {
  const who = personOf(request);
  if (!mayRead(who)) return refuse(who);
  return json({ items: await store().list() });
}
