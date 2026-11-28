// GET /api/feedback/[id] — one item (rule 2), and what this person may do with it (rules 3 and 4). The page shows its
// buttons by this answer alone: it decides no rule itself.
import { personOf } from "../../../../lib/session.ts";
import { mayAccept, mayDecide, mayRead } from "../../../../lib/rules.ts";
import { store } from "../../../../lib/store.ts";
import { ID } from "../../../../lib/feedback.ts";
import { json, refuse } from "../../../../lib/http.ts";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const who = personOf(request);
  if (!mayRead(who)) return refuse(who);
  const { id } = await context.params;
  const item = ID.test(id) ? await store().get(id) : null;
  if (!item) return json({ error: "not_found" }, 404);
  const decide = mayDecide(who);
  return json({
    item,
    may: {
      decide,
      accept: decide && mayAccept(item) && item.state !== "accepted",
      close: decide && item.state !== "closed",
    },
  });
}
