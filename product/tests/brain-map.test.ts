// The map against the app: brain/map.json and the app's real pages and back-end routes must agree, so /brain/map and
// /brain/api cannot drift. The same function draws the difference on the page (lib/brain/map.ts mapDrift).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mapDrift, readMap, realRoutes, realScreens } from "../lib/brain/map.ts";
import { WORDS } from "../lib/words.ts";
import { PEOPLE, ROLES } from "../lib/people.ts";
import { STATES } from "../lib/feedback.ts";

const REPO = join(import.meta.dirname, "..", "..");
const at = (file: string) => join(REPO, ...file.split("/"));

test("map against routes: the map and the app agree, screen for screen and route for route", () => {
  assert.deepEqual(mapDrift(), []);
  assert.equal(readMap().screens.length, realScreens().length);
  assert.equal(readMap().routes.length, realRoutes().length);
});

test("map against routes: a page the map lacks, a screen the app lacks, a route either lacks — each is said", () => {
  const map = readMap();
  const screens = realScreens();
  const routes = realRoutes();
  const lacking = { ...map, screens: map.screens.filter((s) => s.id !== "design") };
  assert.match(mapDrift(lacking, screens, routes).join("\n"), /the app serves \/design .* the map has no such screen/);
  assert.match(mapDrift(map, screens.filter((s) => s.route !== "/sign-in"), routes).join("\n"), /the map's screen «sign-in» \(\/sign-in\) is no page of the app/);
  assert.match(mapDrift(map, screens, [...routes, { call: "DELETE /api/feedback", file: "product/app/api/feedback/route.ts" }]).join("\n"), /the app answers DELETE \/api\/feedback/);
  assert.match(mapDrift(map, screens, routes.filter((r) => r.call !== "POST /api/sign-out")).join("\n"), /the map's route POST \/api\/sign-out is not in the app/);
  const badRole = { ...map, screens: map.screens.map((s) => (s.id === "inbox" ? { ...s, roles: [...s.roles, "owner"] } : s)) };
  assert.match(mapDrift(badRole, screens, routes).join("\n"), /names a role «owner»/);
  const noArabic = { ...map, screens: map.screens.map((s) => (s.id === "inbox" ? { ...s, states: [...s.states, { id: "late", en: "late", ar: "late" }] } : s)) };
  assert.match(mapDrift(noArabic, screens, routes).join("\n"), /«inbox»'s state «late» wants its English and its Arabic/);
  const twice = { ...map, screens: map.screens.map((s) => (s.id === "inbox" ? { ...s, states: [...s.states, s.states[0]] } : s)) };
  assert.match(mapDrift(twice, screens, routes).join("\n"), /has a state «loading» whose id is not one of its own/);
});

test("map: every screen's names are the product's own words, and its roles, devices and states are said", () => {
  for (const s of readMap().screens) {
    const key = `screen_${s.id}` as keyof typeof WORDS.en;
    assert.equal(s.names.en, WORDS.en[key], `en name of «${s.id}»`);
    assert.equal(s.names.ar, WORDS.ar[key], `ar name of «${s.id}»`);
    assert.ok(s.roles.length && s.flows.length && s.devices.length && s.states.length, `«${s.id}»`);
    for (const d of s.devices) assert.ok(["phone", "desktop"].includes(d), `«${s.id}» device ${d}`);
  }
});

test("map: the four rules, each with its code and a test of its own that asks a route, and its words in rules.md", () => {
  const map = readMap();
  assert.deepEqual(map.rules.map((r) => r.n), [1, 2, 3, 4]);
  const code = readFileSync(at("product/lib/rules.ts"), "utf8");
  const page = readFileSync(at("brain/rules.md"), "utf8");
  for (const r of map.rules) {
    const [file, name] = r.code.split(" ");
    assert.equal(file, "product/lib/rules.ts");
    assert.match(code, new RegExp(`export function ${name}\\(`), r.code);
    assert.ok(code.includes(`Rule ${r.n} · ${r.says.slice(0, -1)}`), `rule ${r.n}'s words in the code`);
    assert.match(readFileSync(at(r.test), "utf8"), /from "\.\.\/app\/api\//, `${r.test} asks a route`);
    assert.ok(map.routes.some((x) => x.rules.includes(r.n)), `a route keeps rule ${r.n}`);
    assert.ok(page.includes(r.says), `brain/rules.md says rule ${r.n}`);
  }
});

test("map: the roles, the people and the states are the code's", () => {
  const map = readMap();
  assert.deepEqual(map.product.roles, ["visitor", ...ROLES]);
  assert.deepEqual(map.product.people.map((p) => [p.id, p.role, p.names.en, p.names.ar]), PEOPLE.map((p) => [p.id, p.role, p.name.en, p.name.ar]));
  assert.deepEqual(map.states.map((s) => s.id), [...STATES]);
  for (const s of map.states) {
    assert.equal(s.names.en, WORDS.en[`state_${s.id}` as keyof typeof WORDS.en]);
    assert.equal(s.names.ar, WORDS.ar[`state_${s.id}` as keyof typeof WORDS.ar]);
  }
});

test("map: every flow's journey is a journey of the browser tests", () => {
  const journeys = readFileSync(at("product/e2e/journeys.spec.ts"), "utf8");
  for (const f of readMap().flows) assert.ok(journeys.includes(`test("${f.journey}"`), f.journey);
});
