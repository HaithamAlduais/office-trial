// office/brain on this product: the committed brain/map.json is the one the router, brain/journeys.md and the
// product's readers give now; every table and column of the schema has its note in brain/db.md; every journey's screen
// is a screen; every screen has its names in both languages. The program is the Brain's own (brain-ui/brain.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = join(import.meta.dirname, "..", "..");
type Brain = { check: (root: string) => Promise<string[]>; build: (root: string) => Promise<{ map: { screens: { id: string; roles: string[]; dev: boolean }[] }; data: Record<string, { notRead?: string | null }> }> };
const brain = (): Promise<Brain> => import(pathToFileURL(join(root, "brain-ui", "brain.mjs")).href) as Promise<Brain>;

test("office/brain: the Brain agrees with the code (run «node ../brain-ui/brain.mjs generate» when it does not)", async () => {
  const lines = await (await brain()).check(root);
  assert.deepEqual(lines, [], lines.join("\n"));
});

test("the readers read this product: who opens each screen is asked of the rules, and none says it could not read", async () => {
  const { map, data } = await (await brain()).build(root);
  const roles = Object.fromEntries(map.screens.filter((s) => !s.dev).map((s) => [s.id, s.roles]));
  assert.deepEqual(roles, { home: ["public"], design: ["public"], inbox: ["member", "admin"], inboxId: ["member", "admin"], signIn: ["public"] });
  for (const [name, file] of Object.entries(data)) assert.equal(file.notRead ?? null, null, name);
});
