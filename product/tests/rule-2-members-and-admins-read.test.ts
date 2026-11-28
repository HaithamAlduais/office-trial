// Rule 2 · Only a member or an admin may list and read feedback — asked of GET /api/feedback and GET /api/feedback/[id].
import { asked, withId } from "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { GET as list, POST as send } from "../app/api/feedback/route.ts";
import { GET as one } from "../app/api/feedback/[id]/route.ts";

async function sentOne(): Promise<string> {
  const sent = await send(asked("/api/feedback", null, { body: { what: "Something for rule 2", screen: "inbox" } }));
  return ((await sent.json()) as { id: string }).id;
}

test("rule 2: nobody signed in is asked to sign in (401), for the list and for one item", async () => {
  const id = await sentOne();
  assert.equal((await list(asked("/api/feedback", null))).status, 401);
  assert.equal((await one(asked(`/api/feedback/${id}`, null), withId(id))).status, 401);
});

test("rule 2: a user is refused (403), for the list and for one item, and is given no item", async () => {
  const id = await sentOne();
  const all = await list(asked("/api/feedback", "maya"));
  assert.equal(all.status, 403);
  assert.deepEqual(await all.json(), { error: "refused" });
  const it = await one(asked(`/api/feedback/${id}`, "maya"), withId(id));
  assert.equal(it.status, 403);
  assert.deepEqual(await it.json(), { error: "refused" });
});

for (const who of ["karim", "lena"] as const) {
  test(`rule 2: ${who === "karim" ? "a member" : "an admin"} may list and read`, async () => {
    const id = await sentOne();
    const all = await list(asked("/api/feedback", who));
    assert.equal(all.status, 200);
    const items = ((await all.json()) as { items: { id: string }[] }).items;
    assert.ok(items.some((x) => x.id === id));
    const it = await one(asked(`/api/feedback/${id}`, who), withId(id));
    assert.equal(it.status, 200);
    assert.equal(((await it.json()) as { item: { id: string } }).item.id, id);
  });
}

test("rule 2: a forged cookie is nobody", async () => {
  const forged = new Request("http://localhost/api/feedback", { headers: { cookie: "inbox_session=lena.not-a-signature" } });
  assert.equal((await list(forged)).status, 401);
});

test("rule 2: an item that is not there is 404 for a member", async () => {
  assert.equal((await one(asked("/api/feedback/no-such-item", "karim"), withId("no-such-item"))).status, 404);
  assert.equal((await one(asked("/api/feedback/..%2F..", "karim"), withId("../.."))).status, 404);
});
