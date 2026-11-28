// GET /brain/api/issues — the office's issues, read only, for the Brain's pages: each with its stage, its priority,
// its deadline and its class (needs a person · do now · being built · the office's turn). Read from what is public on
// GitHub, or from BRAIN_ISSUES_FILE (a saved copy). It writes nothing and holds no token of its own; the buttons of
// /brain show the sentence to say to a chat. Served only where /brain is (lib/brain/place.ts brainOn).
import { brainOn, officeSettings } from "../../../../lib/brain/place.ts";
import { doableNow, readTasks, type Task } from "../../../../lib/brain/issues.ts";

export const dynamic = "force-dynamic";

const classOf = (t: Task, doable: Task[]): string =>
  !t.open ? "closed" : t.stage === "needs-human" || t.stage === "ready" ? (doable.includes(t) ? "doable" : "needs") : t.stage === "accepted" ? "building" : t.stage === "not-ready" || t.stage === "proposed" ? "office" : "none";

export async function GET(): Promise<Response> {
  if (!brainOn()) return new Response("Not found", { status: 404 });
  const read = await readTasks();
  const headers = { "cache-control": "no-store" };
  if (!read.tasks) return Response.json({ generated: new Date().toISOString(), repo: officeSettings().repo, tasks: null, why: read.why }, { status: 503, headers });
  const doable = doableNow(read.tasks);
  const tasks = read.tasks.map((t) => ({
    n: t.number,
    title: t.title,
    url: t.url,
    open: t.open,
    stage: t.stage,
    class: classOf(t, doable),
    place: doable.includes(t) ? doable.indexOf(t) + 1 : null,
    prio: t.prio,
    deadline: t.deadline,
    minutes: t.minutes,
    assignees: t.assignees,
    blockedBy: t.blockedBy,
    createdAt: t.createdAt,
    brainLink: `/brain/orders/${t.number}`,
  }));
  return Response.json({ generated: new Date().toISOString(), repo: officeSettings().repo, source: read.source, tasks }, { headers });
}
