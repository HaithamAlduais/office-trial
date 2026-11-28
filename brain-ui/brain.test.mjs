// The Brain's program on scratch repositories: what it reads, what it writes and where, and what office/brain refuses.
// Each test makes a repository of its own in the system's temporary folder; nothing reaches the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { build, check, dbNotes, filesOf, generate, idOf, main, mapDiff, mapText, readJourneys, structure } from "./brain.mjs";

const put = (root, file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
};

/** A small product: two screens, one of them for members, a table with its notes, a journey and the four readers. */
function scratch() {
  const root = mkdtempSync(join(tmpdir(), "brain-ui-"));
  execFileSync("git", ["-c", "init.defaultBranch=test", "init", "-q"], { cwd: root });
  put(root, ".gitignore", "node_modules/\n.brain/\n");
  put(root, "brain/office.json", JSON.stringify({ repo: "someone/product", app: "app", readers: "brain/readers" }));
  put(root, "app/app/page.tsx", `export default function Home() { return <a href="/list">the list</a>; }\n`);
  put(root, "app/app/list/page.tsx", `export default function List() { return <a href={\`/list/\${id}\`}>one</a>; }\n`);
  put(root, "app/app/list/[id]/page.tsx", `"use client";\nexport default function One() { const s = useSearchParams(); s.get("tab"); return null; }\n`);
  put(root, "app/app/brain/[[...slug]]/route.ts", "export function GET() {}\n");
  put(root, "app/app/brain/designsystem/live/page.tsx", "export default function Live() { return null; }\n");
  put(root, "app/node_modules/x/page.tsx", "ignored\n");
  put(root, "brain/readers/screens.mjs", `export default () => ({ languages: ["en", "ar"], product: { en: "P", ar: "ب" }, screens: {
    "/": { module: "home", roles: ["public"], names: { en: "Home", ar: "الرئيسية" }, states: [{ id: "one", en: "one", ar: "واحدة" }] },
    "/list": { module: "list", roles: ["member"], names: { en: "List", ar: "القائمة" }, states: [] },
    "/list/[id]": { module: "list", roles: ["member"], names: { en: "One", ar: "واحد" }, states: [], sample: { id: "a1" } } } });\n`);
  put(root, "brain/readers/roles.mjs", `export default () => ({ roles: [{ id: "member", label: { en: "Member", ar: "عضو" } }] });\n`);
  put(root, "brain/readers/db.mjs", `export default () => ({ tables: { item: { module: "list", columns: [{ name: "id", type: "id", flags: ["pk"] }, { name: "what", type: "text", flags: [] }] } } });\n`);
  put(root, "brain/readers/api.mjs", `export default () => ({ endpoints: [{ method: "GET", path: "/api/items", module: "list", roles: ["member"], ai: false, tests: [] }] });\n`);
  put(root, "brain/db.md", "# The data\n\nOne file.\n\n## item\n\nOne thing.\n\n- `id`: its id.\n- `what`: what it says.\n");
  put(root, "brain/journeys.md", "# Journeys\n\n## 1.1 · A member reads — member\n\n| n | who | screen | element | feature | next |\n|---|---|---|---|---|---|\n| 1 | member | `/list` | «one» | GET /api/items | `/list/[id]` |\n\n## Arrows that are meant\n\n| from | to | label |\n|---|---|---|\n| home | list | the list |\n");
  put(root, "brain/decisions/0001-one.md", "# One decision\n\n**Decided:** 2026-11-28.\n");
  put(root, "brain/rules.md", "# Rules\n\n| # | The rule | Its code | Its own test |\n|---|---|---|---|\n| 1 | Members read. | `mayRead` | `app/tests/rule-1.test.ts` |\n| 2 | Nobody deletes. | `mayDelete` | `app/tests/rule-2.test.ts` |\n");
  put(root, "app/tests/rule-1.test.ts", "// rule 1\n");
  return root;
}
const done = (root) => rmSync(root, { recursive: true, force: true });

test("a screen's id is its path in camelCase, «home» for «/»", () => {
  assert.equal(idOf("/"), "home");
  assert.equal(idOf("/inbox"), "inbox");
  assert.equal(idOf("/inbox/[id]"), "inboxId");
  assert.equal(idOf("/sign-in"), "signIn");
  assert.equal(idOf("/docs/[...rest]"), "docsRest");
});

test("the screens are the app's pages, its own /brain a screen for developers; a page's query and its arrows are read", async () => {
  const root = scratch();
  try {
    const { map } = await build(root);
    assert.deepEqual(map.screens.map((s) => [s.id, s.path, s.dev]), [["home", "/", false], ["list", "/list", false], ["listId", "/list/[id]", false], ["brain", "/brain", true]]);
    assert.deepEqual(map.screens.find((s) => s.id === "listId").query, ["tab"]);
    assert.deepEqual(map.screens.find((s) => s.id === "list").flows, ["1.1"]);
    assert.deepEqual(map.arrows.map((x) => `${x.from}>${x.to}:${x.kind}`), ["home>list:brain", "list>listId:code"], "a found arrow the journeys name is the meant one, once");
    assert.deepEqual(map.roles, ["member", "public"]);
    assert.equal(map.start, "home");
    assert.deepEqual(map.checks.untested, ["GET /api/items"]);
  } finally {
    done(root);
  }
});

test("journeys: the steps by screen id or path, the meant arrows, a dash for no next", () => {
  const screens = [{ id: "home", path: "/" }, { id: "list", path: "/list" }];
  const { journeys, arrows } = readJourneys("## 2.1 · A walk — member\r\n\r\n| n | who | screen | element | feature | next |\r\n|---|---|---|---|---|---|\r\n| 1 | member | `/` | «go» | — | list |\r\n| 2 | member | list | «x» | GET /a | — |\r\n\r\n## Arrows that are meant\r\n\r\n| from | to | label |\r\n|---|---|---|\r\n| `/` | `/list` | go |\r\n", screens);
  assert.deepEqual(journeys, [{ id: "2.1", group: "2", title: "A walk", role: "member", steps: [{ n: 1, who: "member", screen: "home", element: "«go»", feature: null, next: "list" }, { n: 2, who: "member", screen: "list", element: "«x»", feature: "GET /a", next: null }] }]);
  assert.deepEqual(arrows, [{ from: "home", to: "list", label: "go", kind: "brain" }]);
});

test("generate: brain/map.json always; the pages' data only where BRAIN_ROUTE=1 or with --data, and taken away otherwise", async () => {
  const root = scratch();
  const data = join(root, "app", ".brain", "data");
  const before = process.env.BRAIN_ROUTE;
  try {
    delete process.env.BRAIN_ROUTE;
    await generate(root);
    assert.ok(existsSync(join(root, "brain", "map.json")));
    assert.equal(existsSync(data), false, "no flag, no data");
    process.env.BRAIN_ROUTE = "1";
    await generate(root);
    for (const f of ["map", "site", "orders", "md", "decisions", "memory", "skills", "rules", "db", "api", "roles", "versions", "version"]) assert.ok(existsSync(join(data, `${f}.json`)), f);
    process.env.BRAIN_ROUTE = "on";
    await generate(root);
    assert.equal(existsSync(data), false, "only 1 is the flag: the data written before is taken away");
    await generate(root, { data: true });
    assert.ok(existsSync(join(data, "map.json")), "--data writes it");
    const site = JSON.parse(readFileSync(join(data, "site.json"), "utf8"));
    assert.deepEqual(site.languages, ["en", "ar"]);
    const rules = JSON.parse(readFileSync(join(data, "rules.json"), "utf8")).rules;
    assert.deepEqual(rules.map((r) => [r.n, r.code, r.tested]), [[1, "mayRead", true], [2, "mayDelete", false]]);
  } finally {
    if (before === undefined) delete process.env.BRAIN_ROUTE;
    else process.env.BRAIN_ROUTE = before;
    done(root);
  }
});

test("check: passes on a map just generated, and names each way the code and the Brain differ", async () => {
  const root = scratch();
  try {
    await generate(root);
    assert.deepEqual(await check(root), []);
    put(root, "app/app/new/page.tsx", "export default function New() { return null; }\n");
    assert.match((await check(root)).join("\n"), /brain\/map\.json: screen new missing \(the router has \/new\)/);
    assert.match((await check(root)).join("\n"), /the screen new has no name in each language/);
    await generate(root);
    rmSync(join(root, "app", "app", "new"), { recursive: true });
    assert.match((await check(root)).join("\n"), /screen new \(\/new\) is no longer in the router/);
    await generate(root);
    put(root, "brain/db.md", "# The data\n\n## item\n\n- `id`: its id.\n- `gone`: a column that is no more.\n\n## ghost\n\n- `x`: y.\n");
    const db = (await check(root)).join("\n");
    assert.match(db, /brain\/db\.md: item\.what has no note/);
    assert.match(db, /a note for item\.gone, which is no column/);
    assert.match(db, /notes for ghost, which is no table/);
  } finally {
    done(root);
  }
});

test("check: the committed map is compared byte for byte; a journey names screens that are there", async () => {
  const root = scratch();
  try {
    await generate(root);
    const text = readFileSync(join(root, "brain", "map.json"), "utf8");
    writeFileSync(join(root, "brain", "map.json"), text.replace(/\n/g, "\r\n"));
    assert.match((await check(root)).join("\n"), /differs from what brain generate writes now/);
    assert.deepEqual(mapDiff(null, {}), ["brain/map.json is missing: run brain generate"]);
    assert.deepEqual(mapDiff("{", {}), ["brain/map.json is not JSON: run brain generate"]);
    await generate(root);
    put(root, "brain/journeys.md", "## 1.1 · Lost — member\n\n| n | who | screen | element | feature | next |\n|---|---|---|---|---|---|\n| 1 | member | `/nowhere` | x | — | — |\n");
    await generate(root);
    assert.match((await check(root)).join("\n"), /1\.1 step 1 names nowhere, which is no screen/);
  } finally {
    done(root);
  }
});

test("a reader that is missing or fails is said plainly, never guessed, and check fails on it", async () => {
  const root = scratch();
  try {
    put(root, "brain/readers/roles.mjs", `export default () => { throw new Error("no roles file here"); };\n`);
    rmSync(join(root, "brain", "readers", "api.mjs"));
    const { data } = await build(root);
    assert.match(data["roles.json"].notRead, /the reader brain\/readers\/roles\.mjs failed: no roles file here/);
    assert.match(data["api.json"].notRead, /no reader brain\/readers\/api/);
    await generate(root);
    const lines = (await check(root)).join("\n");
    assert.match(lines, /no roles file here/);
    assert.match(lines, /no reader brain\/readers\/api/);
  } finally {
    done(root);
  }
});

test("the files it reads are git's, never what is ignored or what the gate copies in for a run", () => {
  const root = scratch();
  try {
    put(root, "app/tests-base/x.test.ts", "the base's copy\n");
    put(root, "app/e2e-base/x.spec.ts", "the base's copy\n");
    put(root, "app/.brain/data/map.json", "{}");
    const files = filesOf(root);
    assert.ok(files.includes("app/app/page.tsx"));
    for (const f of files) assert.doesNotMatch(f, /node_modules|tests-base|e2e-base|\.brain\//, f);
    assert.deepEqual(structure(["a/b/c.txt", "a/d.txt", "e/f.txt", "top.txt"]), [{ name: "a", files: 2, kids: [{ name: "b", files: 1, kids: [] }] }, { name: "e", files: 1, kids: [] }]);
  } finally {
    done(root);
  }
});

test("db.md's notes: a table's line, its columns' notes; a heading of one '#' ends the notes", () => {
  assert.deepEqual(dbNotes("# Data\n\nIntro.\n\n## item\n\nOne thing.\n\n- `id`: its id.\n- `what`: what: it says.\n\n# Other\n\n- `x`: not a note.\n"), { item: { about: "One thing.", columns: { id: "its id.", what: "what: it says." } } });
});

test("the command prints one line, office/brain: passed or failed, and exits 1 on a failure", async () => {
  const root = scratch();
  const said = [];
  try {
    assert.equal(await main(["generate"], { cwd: root, say: (l) => said.push(l) }), 0);
    assert.match(said.pop(), /^brain generate [\d.]+: 4 screens, 2 arrows in brain\/map\.json; no pages' data/);
    assert.equal(await main(["check"], { cwd: root, say: (l) => said.push(l) }), 0);
    assert.equal(said.pop(), "office/brain: passed");
    put(root, "app/app/new/page.tsx", "export default function New() { return null; }\n");
    assert.equal(await main(["check"], { cwd: root, say: (l) => said.push(l) }), 1);
    assert.ok(said.some((l) => /^office\/brain: failed brain\/map\.json: screen new missing/.test(l)), said.join("\n"));
    assert.equal(await main(["check", "--strict"], { cwd: root, say: (l) => said.push(l) }), 1);
    assert.ok(said.some((l) => /does not name the arrow found in the code: list → listId/.test(l)), said.join("\n"));
    assert.equal(mapText({ a: 1 }), '{\n  "a": 1\n}\n');
  } finally {
    done(root);
  }
});

test("the pages' words: both languages hold the same keys, none empty, the Arabic in Arabic letters where it is words", () => {
  const words = JSON.parse(readFileSync(fileURLToPath(new URL("./words.json", import.meta.url)), "utf8"));
  assert.deepEqual(Object.keys(words).sort(), ["ar", "en"]);
  assert.deepEqual(Object.keys(words.ar).sort(), Object.keys(words.en).sort());
  // a sentence said to a chat, a language's own name and a place of a value are the same in both
  const same = new Set(["lang_en", "lang_ar", "sayAccept", "sayAcceptV", "sayChange"]);
  for (const [k, v] of Object.entries(words.ar)) {
    assert.ok(v.trim(), `ar.${k} is empty`);
    assert.ok(words.en[k].trim(), `en.${k} is empty`);
    if (!same.has(k)) assert.match(v, /[؀-ۿ]/, `ar.${k} is not written in Arabic`);
    assert.deepEqual([...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(), [...words.en[k].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(), `${k}: the same {places} in both`);
  }
  // every word the pages ask for is there
  const code = readFileSync(fileURLToPath(new URL("./brain.js", import.meta.url)), "utf8");
  for (const m of code.matchAll(/t\("([\w-]+)"/g)) assert.ok(m[1] in words.en, `brain.js asks for «${m[1]}»`);
});
