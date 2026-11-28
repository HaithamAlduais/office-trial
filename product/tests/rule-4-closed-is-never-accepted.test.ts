// Rule 4 · A closed item cannot be accepted — asked of POST /api/feedback/[id]/accept, by an admin.
import { asked, withId } from "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { POST as send } from "../app/api/feedback/route.ts";
import { GET as one } from "../app/api/feedback/[id]/route.ts";
import { POST as accept } from "../app/api/feedback/[id]/accept/route.ts";
import { POST as close } from "../app/api/feedback/[id]/close/route.ts";

async function closedOne(): Promise<string> {
  const sent = await send(asked("/api/feedback", null, { body: { what: "Something for rule 4", screen: "item" } }));
  const { id } = (await sent.json()) as { id: string };
  assert.equal((await close(asked(`/api/feedback/${id}/close`, "lena", { body: {} }), withId(id))).status, 200);
  return id;
}

test("rule 4: an admin who accepts a closed item is refused (409), and it stays closed", async () => {
  const id = await closedOne();
  const r = await accept(asked(`/api/feedback/${id}/accept`, "lena", { body: {} }), withId(id));
  assert.equal(r.status, 409);
  assert.deepEqual(await r.json(), { error: "closed" });
  const it = (await (await one(asked(`/api/feedback/${id}`, "lena"), withId(id))).json()) as { item: { state: string; history: { state: string }[] }; may: { accept: boolean; close: boolean } };
  assert.equal(it.item.state, "closed");
  assert.deepEqual(it.item.history.map((s) => s.state), ["closed"]);
  assert.equal(it.may.accept, false, "the item's answer offers no Accept");
  assert.equal(it.may.close, false, "nor a second Close");
});

test("rule 4: an accepted item may be accepted again, which changes nothing", async () => {
  const sent = await send(asked("/api/feedback", null, { body: { what: "Accepted twice", screen: "item" } }));
  const { id } = (await sent.json()) as { id: string };
  await accept(asked(`/api/feedback/${id}/accept`, "lena", { body: {} }), withId(id));
  const again = await accept(asked(`/api/feedback/${id}/accept`, "lena", { body: {} }), withId(id));
  assert.equal(again.status, 200);
  const item = ((await again.json()) as { item: { state: string; history: unknown[] } }).item;
  assert.equal(item.state, "accepted");
  assert.equal(item.history.length, 1);
});

test("rule 4: many accepts racing a close end closed or accepted-then-closed, never accepted after closed", async () => {
  const sent = await send(asked("/api/feedback", null, { body: { what: "A race", screen: "item" } }));
  const { id } = (await sent.json()) as { id: string };
  const presses = [
    close(asked(`/api/feedback/${id}/close`, "lena", { body: {} }), withId(id)),
    ...Array.from({ length: 10 }, () => accept(asked(`/api/feedback/${id}/accept`, "lena", { body: {} }), withId(id))),
  ];
  await Promise.all(presses);
  const it = (await (await one(asked(`/api/feedback/${id}`, "lena"), withId(id))).json()) as { item: { state: string; history: { state: string }[] } };
  assert.equal(it.item.state, "closed");
  const steps = it.item.history.map((s) => s.state);
  assert.equal(steps.at(-1), "closed");
  assert.ok(steps.indexOf("closed") === steps.length - 1, `nothing after the close: ${steps.join(", ")}`);
});
