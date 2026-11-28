// Rule 1 · Anyone may send feedback — asked of the route itself, POST /api/feedback.
import { asked, type Who } from "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../app/api/feedback/route.ts";

const ANYONE: Who[] = [null, "maya", "karim", "lena"];

for (const who of ANYONE) {
  test(`rule 1: ${who ?? "a visitor who is not signed in"} may send feedback, and it lands as New`, async () => {
    const what = `Sent by ${who ?? "nobody"} for rule 1`;
    const sent = await POST(asked("/api/feedback", who, { body: { what, screen: "send", contact: "" } }));
    assert.equal(sent.status, 201);
    const { id } = (await sent.json()) as { id: string };
    const list = await GET(asked("/api/feedback", "karim"));
    const items = ((await list.json()) as { items: { id: string; what: string; state: string; by: string | null; contact: string | null }[] }).items;
    const item = items.find((x) => x.id === id);
    assert.ok(item, "the item is in the list");
    assert.equal(item.what, what);
    assert.equal(item.state, "new");
    assert.equal(item.by, who);
    assert.equal(item.contact, null);
  });
}

test("rule 1: what is sent must say something, name a known screen, and be JSON", async () => {
  const cases: { body: unknown; headers?: Record<string, string> }[] = [
    { body: { what: "   ", screen: "send" } },
    { body: { what: "x".repeat(2001), screen: "send" } },
    { body: { what: "Fine words", screen: "nowhere" } },
    { body: { what: "Fine words", screen: "send", contact: "c".repeat(201) } },
    { body: "not json at all" },
    { body: { what: "Fine words", screen: "send" }, headers: { "content-type": "text/plain" } },
  ];
  for (const c of cases) {
    const sent = await POST(asked("/api/feedback", null, c));
    assert.equal(sent.status, 400, JSON.stringify(c).slice(0, 60));
  }
});
