// The Brain's other readers: where /brain is served, the office's tasks from GitHub's issues, and the orders' sketches.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { brainOn, inside } from "../lib/brain/place.ts";
import { doableNow, needsHuman, taskOf } from "../lib/brain/issues.ts";
import { listOrders, pictureOf, problemsOfSketch } from "../lib/brain/orders.ts";
import { screenKeys } from "../lib/brain/map.ts";

test("the switch: /brain is served locally and where BRAIN_ROUTE is 1; a production build without it serves none", () => {
  const env = process.env as Record<string, string | undefined>;
  const before = { node: env.NODE_ENV, route: env.BRAIN_ROUTE };
  try {
    for (const [node, route, want] of [
      [undefined, undefined, true],
      ["development", undefined, true],
      ["test", undefined, true],
      ["production", undefined, false],
      ["production", "off", false],
      ["production", "yes", false],
      ["production", "on", false],
      ["production", "true", false],
      ["production", "1", true],
    ] as const) {
      if (node === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = node;
      if (route === undefined) delete env.BRAIN_ROUTE;
      else env.BRAIN_ROUTE = route;
      assert.equal(brainOn(), want, `NODE_ENV=${node} BRAIN_ROUTE=${route}`);
    }
  } finally {
    if (before.node === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = before.node;
    if (before.route === undefined) delete env.BRAIN_ROUTE;
    else env.BRAIN_ROUTE = before.route;
  }
});

test("a file of the Brain is read from inside its folder only", () => {
  const root = join("C:", "repo", "brain");
  assert.ok(inside(root, "orders/2/pictures/x.png"));
  assert.equal(inside(root, "../product/.data/inbox.json"), null);
  assert.equal(inside(root, "orders/../../secret"), null);
});

const issue = (n: number, labels: string[], extra: Record<string, unknown> = {}) => ({
  number: n,
  title: `Task ${n}`,
  html_url: `https://github.com/o/r/issues/${n}`,
  state: "open",
  body: "",
  labels: labels.map((name) => ({ name })),
  assignees: [],
  created_at: `2026-11-${String(10 + n).padStart(2, "0")}T00:00:00Z`,
  ...extra,
});

test("tasks: the stage is the one stage label; priority, deadline, minutes and «blocked by» are read", () => {
  const t = taskOf(issue(3, ["office", "ready", "prio:1"], { body: "Do it.\nDeadline: 2026-12-01\nMinutes: 45", issue_dependencies_summary: { blocked_by: 2 }, assignees: [{ login: "someone" }] }));
  assert.deepEqual([t.stage, t.prio, t.deadline, t.minutes, t.blockedBy, t.assignees], ["ready", 1, "2026-12-01", 45, 2, ["someone"]]);
  assert.equal(taskOf(issue(4, ["office"])).prio, 3, "no priority label counts as 3");
  assert.equal(taskOf(issue(5, ["office", "ready", "accepted"])).stage, null, "two stage labels are no stage");
  assert.equal(taskOf(issue(6, ["office"], { milestone: { due_on: "2026-12-24T08:00:00Z" } })).deadline, "2026-12-24");
});

test("tasks: «can be done now» is ready, open and blocked by nothing, by priority, deadline and age; «needs a human» apart", () => {
  const tasks = [
    taskOf(issue(1, ["office", "ready", "prio:2"])),
    taskOf(issue(2, ["office", "ready", "prio:1"], { body: "Deadline: 2026-12-20" })),
    taskOf(issue(3, ["office", "ready", "prio:1"], { body: "Deadline: 2026-12-10" })),
    taskOf(issue(4, ["office", "ready"], { issue_dependencies_summary: { blocked_by: 1 } })),
    taskOf(issue(5, ["office", "ready"], { state: "closed" })),
    taskOf(issue(6, ["office", "needs-human"])),
    taskOf(issue(7, ["office", "not-ready"])),
  ];
  assert.deepEqual(doableNow(tasks).map((t) => t.number), [3, 2, 1]);
  assert.deepEqual(needsHuman(tasks).map((t) => t.number), [6]);
});

test("orders: every order's sketch can be drawn, and its pictures are named <screenId>.<state>.<before|after>.<390|1280>.<lang>.png", () => {
  const orders = listOrders(screenKeys());
  for (const o of orders) {
    assert.deepEqual(o.problems, [], `brain/orders/${o.n}`);
    for (const p of o.pictures) {
      const x = pictureOf(p);
      assert.ok(x, `brain/orders/${o.n}/pictures/${p} is no picture's name`);
      assert.ok(o.sketch?.screens?.some((s) => s.screen === x.screen && s.state === x.state), `brain/orders/${o.n}/pictures/${p}: no such screen and state in the sketch`);
    }
  }
  const folders = readdirSync(join(import.meta.dirname, "..", "..", "brain", "orders")).filter((f) => /^\d+$/.test(f));
  assert.equal(orders.length, folders.length, "every folder of an order is read");
});

test("orders: a sketch that cannot be drawn says why", () => {
  const screens = screenKeys();
  const ok = { issue: 9, version: 1, title: { en: "A title", ar: "عنوان" }, kind: "note", note: { before: "Before.", after: "After." } };
  assert.deepEqual(problemsOfSketch(ok, 9, screens), []);
  assert.match(problemsOfSketch({ ...ok, issue: 8 }, 9, screens).join(), /its issue is 8, in the folder of 9/);
  assert.match(problemsOfSketch({ ...ok, title: { en: "A title", ar: "only English" } }, 9, screens).join(), /its English and its Arabic/);
  const screen = (nodes: unknown[]) => ({ ...ok, kind: "screens", note: undefined, screens: [{ screen: "inbox", state: "list", today: [], sketch: nodes }] });
  assert.deepEqual(problemsOfSketch(screen([{ part: "Card", title: { word: "inboxTitle" }, children: [{ part: "Badge", state: "new", text: "3" }] }]), 9, screens), []);
  assert.match(problemsOfSketch(screen([{ part: "Script", text: "x" }]), 9, screens).join(), /no part «Script»/);
  assert.match(problemsOfSketch(screen([{ part: "Text", text: { word: "noSuchWord" } }]), 9, screens).join(), /no word «noSuchWord»/);
  assert.match(problemsOfSketch(screen([{ view: "InboxList", items: [{ id: "x" }] }]), 9, screens).join(), /items\[0\]: «what» is missing/);
  assert.match(problemsOfSketch({ ...screen([]), screens: [{ screen: "nowhere", today: [], sketch: [] }] }, 9, screens).join(), /no screen «nowhere» in the map/);
  assert.match(problemsOfSketch({ ...screen([]), screens: [{ screen: "inbox", state: "full", today: [], sketch: [] }] }, 9, screens).join(), /the screen «inbox» has no state «full» \(its states: loading, /);
  assert.match(problemsOfSketch({ ...screen([]), screens: [{ screen: "inbox", today: [], sketch: [] }] }, 9, screens).join(), /has no state «undefined»/);
});

test("a picture's name: <screenId>.<state>.<before|after>.<390|1280>.<lang>.png, and nothing else", () => {
  assert.deepEqual(pictureOf("inbox.list.after.390.ar.png"), { screen: "inbox", state: "list", when: "after", width: 390, lang: "ar" });
  assert.deepEqual(pictureOf("sign-in.signed-out.before.1280.en.png"), { screen: "sign-in", state: "signed-out", when: "before", width: 1280, lang: "en" });
  for (const bad of ["0-today-phone-en.png", "inbox.list.after.400.ar.png", "inbox.list.later.390.ar.png", "inbox.list.after.390.ar.jpg", "Inbox.list.after.390.ar.png"]) assert.equal(pictureOf(bad), null, bad);
});
