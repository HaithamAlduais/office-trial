// The product's map (brain/map.json) is held to the code: every screen is a page, every route is a file that answers
// that method, every rule names its code and its own test, and the names are the product's own words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { WORDS } from "../lib/words.ts";
import { PEOPLE } from "../lib/people.ts";
import { STATES } from "../lib/feedback.ts";

const REPO = join(import.meta.dirname, "..", "..");
const map = JSON.parse(readFileSync(join(REPO, "brain", "map.json"), "utf8")) as {
  product: { people: { id: string; role: string; names: { en: string; ar: string } }[] };
  screens: { id: string; route: string; file: string; names: { en: string; ar: string }; who: string[]; reads: string[]; writes: string[]; states: string[] }[];
  routes: { call: string; file: string; who: string[]; rules: number[] }[];
  rules: { n: number; says: string; code: string; test: string }[];
  states: { id: string; names: { en: string; ar: string } }[];
  journeys: { says: string; file: string }[];
};

const WHO = new Set(["everyone", "user", "member", "admin"]);
const at = (file: string) => join(REPO, ...file.split("/"));

test("map: every page of the app is a screen of the map, and every screen is a page at its route", () => {
  const app = join(REPO, "product", "app");
  const pages = readdirSync(app, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name === "page.tsx")
    .map((d) => relative(REPO, join(d.parentPath, d.name)).split(sep).join("/"));
  assert.deepEqual(map.screens.map((s) => s.file).sort(), pages.sort());
  for (const s of map.screens) {
    const want = s.route === "/" ? "product/app/page.tsx" : `product/app${s.route}/page.tsx`;
    assert.equal(s.file, want, `screen «${s.id}»`);
  }
});

test("map: every screen has both names (the product's own words), who may use it, and its states", () => {
  for (const s of map.screens) {
    const key = `screen_${s.id}` as keyof typeof WORDS.en;
    assert.equal(s.names.en, WORDS.en[key], `en name of «${s.id}»`);
    assert.equal(s.names.ar, WORDS.ar[key], `ar name of «${s.id}»`);
    assert.ok(s.who.length && s.who.every((w) => WHO.has(w)), `who of «${s.id}»`);
    assert.ok(s.states.length, `states of «${s.id}»`);
  }
});

test("map: every route the screens read or write is in the map, and every route answers its method", async () => {
  const calls = new Set(map.routes.map((r) => r.call));
  for (const s of map.screens) for (const c of [...s.reads, ...s.writes]) assert.ok(calls.has(c), `«${s.id}» names ${c}`);
  for (const r of map.routes) {
    const [method, path] = r.call.split(" ");
    assert.equal(r.file, `product/app${path}/route.ts`, r.call);
    assert.ok(existsSync(at(r.file)), r.file);
    const mod = (await import(`file://${at(r.file).split(sep).join("/")}`)) as Record<string, unknown>;
    assert.equal(typeof mod[method], "function", `${r.call} has no ${method}`);
    assert.ok(r.who.every((w) => WHO.has(w)), `who of ${r.call}`);
  }
});

test("map: the four rules, each with its code and a test of its own that asks a route", () => {
  assert.deepEqual(map.rules.map((r) => r.n), [1, 2, 3, 4]);
  const code = readFileSync(at("product/lib/rules.ts"), "utf8");
  for (const r of map.rules) {
    const [file, name] = r.code.split(" ");
    assert.equal(file, "product/lib/rules.ts");
    assert.match(code, new RegExp(`export function ${name}\\(`), r.code);
    assert.ok(code.includes(`Rule ${r.n} · ${r.says.slice(0, -1)}`), `rule ${r.n}'s words in the code`);
    const testText = readFileSync(at(r.test), "utf8");
    assert.match(testText, /from "\.\.\/app\/api\//, `${r.test} asks a route`);
    assert.ok(map.routes.some((x) => x.rules.includes(r.n)), `a route keeps rule ${r.n}`);
  }
  const rulesPage = readFileSync(at("brain/rules.md"), "utf8");
  for (const r of map.rules) assert.ok(rulesPage.includes(r.says), `brain/rules.md says rule ${r.n}`);
});

test("map: the people and the states are the code's", () => {
  assert.deepEqual(map.product.people.map((p) => [p.id, p.role, p.names.en, p.names.ar]), PEOPLE.map((p) => [p.id, p.role, p.name.en, p.name.ar]));
  assert.deepEqual(map.states.map((s) => s.id), [...STATES]);
  for (const s of map.states) {
    assert.equal(s.names.en, WORDS.en[`state_${s.id}` as keyof typeof WORDS.en]);
    assert.equal(s.names.ar, WORDS.ar[`state_${s.id}` as keyof typeof WORDS.ar]);
  }
});

test("map: every journey is in its file", () => {
  for (const j of map.journeys) assert.ok(readFileSync(at(j.file), "utf8").includes(`"${j.says}"`), j.says);
});
