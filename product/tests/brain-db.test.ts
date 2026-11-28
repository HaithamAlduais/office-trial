// The data page against the schema: brain/db.md's notes and product/lib/schema.ts must agree, so /brain/db cannot drift
// from the data; and the store keeps every row to the schema.
import "./helpers.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dbDrift, readDbNotes } from "../lib/brain/db.ts";
import { problemsOf, TABLES } from "../lib/schema.ts";
import { feedbackFrom, type Feedback } from "../lib/feedback.ts";
import { fileStore } from "../lib/store.ts";
import { PEOPLE } from "../lib/people.ts";

const SEED = join(import.meta.dirname, "..", "data", "seed.json");

test("db against schema: the notes and the schema agree, table for table and column for column", () => {
  assert.deepEqual(dbDrift(), []);
  const notes = readDbNotes();
  assert.deepEqual(notes.tables.map((t) => t.name), TABLES.map((t) => t.name));
});

test("db against schema: a column with no note, a note with no column, a table with no notes — each is said", () => {
  const notes = readDbNotes();
  const lessNotes = { ...notes, tables: notes.tables.map((t) => (t.name === "feedback" ? { ...t, columns: Object.fromEntries(Object.entries(t.columns).filter(([c]) => c !== "contact")) } : t)) };
  assert.match(dbDrift(TABLES, lessNotes).join("\n"), /«feedback\.contact» has no note/);
  const moreNotes = { ...notes, tables: notes.tables.map((t) => (t.name === "step" ? { ...t, columns: { ...t.columns, why: "a column the schema lacks" } } : t)) };
  assert.match(dbDrift(TABLES, moreNotes).join("\n"), /a note for «step\.why», which is no column/);
  assert.match(dbDrift(TABLES, { ...notes, tables: notes.tables.filter((t) => t.name !== "step") }).join("\n"), /the table «step» has no notes/);
  const moreTables = [...TABLES, { name: "comment", key: "id", columns: [] }];
  assert.match(dbDrift(moreTables, notes).join("\n"), /the table «comment» has no notes/);
});

test("schema: the seed's made-up rows and a newly sent row keep it; broken rows do not", () => {
  const seed = JSON.parse(readFileSync(SEED, "utf8")) as { items: unknown[] };
  for (const row of seed.items) assert.deepEqual(problemsOf("feedback", row), []);
  const made = feedbackFrom({ what: "Fine words", screen: "send", contact: "" }, PEOPLE[0]) as Feedback;
  assert.deepEqual(problemsOf("feedback", made), []);
  const good = seed.items[1] as Record<string, unknown>;
  assert.match(problemsOf("feedback", { ...good, state: "lost" }).join(), /«state» is none of new, accepted, closed/);
  assert.match(problemsOf("feedback", { ...good, by: "someone" }).join(), /«by» is none of the people/);
  assert.match(problemsOf("feedback", { ...good, extra: 1 }).join(), /«extra» is no column/);
  assert.match(problemsOf("feedback", { ...good, history: [{ state: "accepted", by: "lena" }] }).join(), /history\[0\]: «at» is missing/);
  assert.match(problemsOf("feedback", { ...good, at: "yesterday" }).join(), /«at» is not a time/);
});

test("schema: the store refuses to write a broken row, and to read a file that holds one", async () => {
  const dir = mkdtempSync(join(tmpdir(), "inbox-schema-"));
  const store = fileStore(join(dir, "inbox.json"));
  const seed = JSON.parse(readFileSync(SEED, "utf8")) as { items: Feedback[] };
  await assert.rejects(store.add({ ...seed.items[0], id: "bad-one", state: "lost" as Feedback["state"] }), /«state» is none of/);
  const broken = join(dir, "broken.json");
  writeFileSync(broken, JSON.stringify({ items: [{ ...seed.items[0], what: "" }] }));
  await assert.rejects(fileStore(broken).list(), /item 1: «what» is not a text/);
});
