// POST /api/feedback/[id]/accept — an admin accepts an item (rule 3); a closed item cannot be accepted (rule 4).
import { personOf } from "../../../../../lib/session.ts";
import { mayAccept, mayDecide } from "../../../../../lib/rules.ts";
import { store } from "../../../../../lib/store.ts";
import { ID, moved } from "../../../../../lib/feedback.ts";
import { bodyOf, json, refuse } from "../../../../../lib/http.ts";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const who = personOf(request);
  if (!who || !mayDecide(who)) return refuse(who);
  if (!(await bodyOf(request))) return json({ error: "json_only" }, 415);
  const { id } = await context.params;
  const done = ID.test(id) ? await store().update(id, (item) => (mayAccept(item) ? moved(item, "accepted", who) : "closed")) : null;
  if (done === null) return json({ error: "not_found" }, 404);
  if (typeof done === "string") return json({ error: done }, 409);
  return json({ item: done });
}
