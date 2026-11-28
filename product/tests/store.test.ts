// The file store: it starts from the seed, keeps every write when many come at once, and changes one item in one step.
import "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileStore } from "../lib/store.ts";
import type { Feedback } from "../lib/feedback.ts";

const SEED = join(import.meta.dirname, "..", "data", "seed.json");
const fresh = () => join(mkdtempSync(join(tmpdir(), "inbox-store-")), "inbox.json");

const made = (n: number, at = `2026-11-28T10:${String(n % 60).padStart(2, "0")}:00.000Z`): Feedback => ({
  id: `t-${n}`,
  what: `Item ${n}`,
  screen: "other",
  contact: null,
  state: "new",
  at,
  by: null,
  history: [],
});

test("store: a new file starts from the seed, made-up items only, newest first", async () => {
  const file = fresh();
  const items = await fileStore(file, SEED).list();
  const seed = JSON.parse(readFileSync(SEED, "utf8")) as { items: Feedback[] };
  assert.equal(items.length, seed.items.length);
  assert.deepEqual(items.map((x) => x.at), [...items.map((x) => x.at)].sort().reverse());
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), seed, "the seed is written to the file as it is");
});

test("store: a hundred adds at once are all kept", async () => {
  const file = fresh();
  const store = fileStore(file);
  await Promise.all(Array.from({ length: 100 }, (_, n) => store.add(made(n))));
  const kept = (JSON.parse(readFileSync(file, "utf8")) as { items: Feedback[] }).items;
  assert.equal(kept.length, 100);
  assert.equal(new Set(kept.map((x) => x.id)).size, 100);
});

test("store: update writes the new item, writes nothing on a refusal, and says when there is no such item", async () => {
  const file = fresh();
  const store = fileStore(file);
  await store.add(made(1));
  const refused = await store.update("t-1", () => "closed");
  assert.equal(refused, "closed");
  assert.equal((await store.get("t-1"))?.state, "new");
  const changed = await store.update("t-1", (x) => ({ ...x, state: "accepted" }));
  assert.equal(typeof changed === "object" && changed?.state, "accepted");
  assert.equal((await store.get("t-1"))?.state, "accepted");
  assert.equal(await store.update("t-404", (x) => x), null);
  assert.equal(await store.get("t-404"), null);
});
