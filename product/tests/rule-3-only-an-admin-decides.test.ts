// Rule 3 · Only an admin may accept or close — asked of POST /api/feedback/[id]/accept and /close.
import { asked, withId, type Who } from "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { POST as send } from "../app/api/feedback/route.ts";
import { GET as one } from "../app/api/feedback/[id]/route.ts";
import { POST as accept } from "../app/api/feedback/[id]/accept/route.ts";
import { POST as close } from "../app/api/feedback/[id]/close/route.ts";

async function sentOne(): Promise<string> {
  const sent = await send(asked("/api/feedback", null, { body: { what: "Something for rule 3", screen: "item" } }));
  return ((await sent.json()) as { id: string }).id;
}

async function stateOf(id: string): Promise<string> {
  const it = await one(asked(`/api/feedback/${id}`, "lena"), withId(id));
  return ((await it.json()) as { item: { state: string } }).item.state;
}

const NOT_ADMINS: [Who, number][] = [
  [null, 401],
  ["maya", 403],
  ["karim", 403],
];

for (const [who, status] of NOT_ADMINS) {
  for (const [name, route] of [["accept", accept], ["close", close]] as const) {
    test(`rule 3: ${who ?? "nobody signed in"} may not ${name} (${status}), and the item stays New`, async () => {
      const id = await sentOne();
      const r = await route(asked(`/api/feedback/${id}/${name}`, who, { body: {} }), withId(id));
      assert.equal(r.status, status);
      assert.equal(await stateOf(id), "new");
    });
  }
}

test("rule 3: an admin accepts, and the item says who and when", async () => {
  const id = await sentOne();
  const r = await accept(asked(`/api/feedback/${id}/accept`, "lena", { body: {} }), withId(id));
  assert.equal(r.status, 200);
  const item = ((await r.json()) as { item: { state: string; history: { state: string; by: string }[] } }).item;
  assert.equal(item.state, "accepted");
  assert.deepEqual(item.history.map((s) => [s.state, s.by]), [["accepted", "lena"]]);
  assert.equal(await stateOf(id), "accepted");
});

test("rule 3: an admin closes, from New and from Accepted", async () => {
  const fromNew = await sentOne();
  assert.equal((await close(asked(`/api/feedback/${fromNew}/close`, "lena", { body: {} }), withId(fromNew))).status, 200);
  assert.equal(await stateOf(fromNew), "closed");
  const fromAccepted = await sentOne();
  await accept(asked(`/api/feedback/${fromAccepted}/accept`, "lena", { body: {} }), withId(fromAccepted));
  assert.equal((await close(asked(`/api/feedback/${fromAccepted}/close`, "lena", { body: {} }), withId(fromAccepted))).status, 200);
  assert.equal(await stateOf(fromAccepted), "closed");
});

test("rule 3: the item's answer tells a member it may do nothing, and an admin what it may do", async () => {
  const id = await sentOne();
  const member = (await (await one(asked(`/api/feedback/${id}`, "karim"), withId(id))).json()) as { may: unknown };
  assert.deepEqual(member.may, { decide: false, accept: false, close: false });
  const admin = (await (await one(asked(`/api/feedback/${id}`, "lena"), withId(id))).json()) as { may: unknown };
  assert.deepEqual(admin.may, { decide: true, accept: true, close: true });
});

test("rule 3: a decision must come as JSON, so another site's form cannot make one", async () => {
  const id = await sentOne();
  const r = await accept(asked(`/api/feedback/${id}/accept`, "lena", { body: "x=1", headers: { "content-type": "application/x-www-form-urlencoded" } }), withId(id));
  assert.equal(r.status, 415);
  assert.equal(await stateOf(id), "new");
});
