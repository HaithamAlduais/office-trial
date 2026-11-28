// The product's map (brain/map.json) and the app's real screens and routes, read from its files. /brain/map and
// /brain/api draw from both, and mapDrift() says where they differ: the page shows it, and a check
// (product/tests/brain-map.test.ts) fails on it, so the map cannot drift from the app.
import { join, relative, sep } from "node:path";
import { brainDir, productDir, readJson, readText, walk } from "./place.ts";

export type Names = { en: string; ar: string };
export type Screen = {
  id: string;
  route: string;
  file: string;
  names: Names;
  roles: string[];
  flows: string[];
  module: string;
  devices: string[];
  reads: string[];
  writes: string[];
  states: { id: string; en: string; ar: string }[];
};
export type Flow = { id: string; names: Names; screens: string[]; journey: string };
export type Route = { call: string; file: string; who: string[]; rules: number[]; answers: Record<string, string> };
export type Rule = { n: number; says: string; code: string; test: string };
export type ProductMap = {
  product: { folder: string; names: Names; languages: string[]; roles: string[]; modules: { id: string; names: Names }[]; people: { id: string; role: string; names: Names }[] };
  screens: Screen[];
  flows: Flow[];
  routes: Route[];
  rules: Rule[];
  states: { id: string; names: Names; to: string[] }[];
};

export const readMap = (): ProductMap => {
  const map = readJson<ProductMap>(join(brainDir(), "map.json"));
  if (!map) throw new Error("brain/map.json is missing");
  return map;
};

const slashed = (p: string) => p.split(sep).join("/");

/** Each screen of the map with its states' ids: what a sketch's screen and state are held to. */
export const screenKeys = (map: ProductMap): { id: string; states: string[] }[] => map.screens.map((s) => ({ id: s.id, states: s.states.map((x) => x.id) }));

/** The app's screens, by its page files: the route each one serves. The Brain's own pages are not screens. */
export function realScreens(): { route: string; file: string }[] {
  const app = join(productDir(), "app");
  return walk(app, /^page\.tsx$/)
    .map((full) => slashed(relative(app, full)))
    .filter((rel) => !rel.startsWith("brain/"))
    .map((rel) => {
      const parts = rel.split("/").slice(0, -1).filter((p) => !/^\(.*\)$/.test(p));
      return { route: `/${parts.join("/")}`, file: `product/app/${rel}` };
    });
}

/** The app's back-end routes, by their route files: each method each one answers. */
export function realRoutes(): { call: string; file: string }[] {
  const api = join(productDir(), "app", "api");
  const out: { call: string; file: string }[] = [];
  for (const full of walk(api, /^route\.ts$/)) {
    const rel = slashed(relative(api, full));
    const path = `/api/${rel.split("/").slice(0, -1).join("/")}`;
    const code = readText(full) ?? "";
    for (const m of code.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)) out.push({ call: `${m[1]} ${path}`, file: `product/app/api/${rel}` });
  }
  return out.sort((a, b) => a.call.localeCompare(b.call));
}

/** Where the map and the app differ, one line each; none when they agree. */
export function mapDrift(map: ProductMap = readMap(), screens = realScreens(), routes = realRoutes()): string[] {
  const out: string[] = [];
  for (const s of screens) if (!map.screens.some((m) => m.route === s.route && m.file === s.file)) out.push(`the app serves ${s.route} (${s.file}), and the map has no such screen`);
  for (const m of map.screens) if (!screens.some((s) => s.route === m.route && s.file === m.file)) out.push(`the map's screen «${m.id}» (${m.route}) is no page of the app`);
  for (const r of routes) if (!map.routes.some((m) => m.call === r.call && m.file === r.file)) out.push(`the app answers ${r.call} (${r.file}), and the map has no such route`);
  for (const m of map.routes) if (!routes.some((r) => r.call === m.call && r.file === m.file)) out.push(`the map's route ${m.call} is not in the app`);
  const ids = new Set(map.screens.map((s) => s.id));
  const roles = new Set(map.product.roles);
  const modules = new Set(map.product.modules.map((m) => m.id));
  for (const f of map.flows) for (const s of f.screens) if (!ids.has(s)) out.push(`the flow «${f.id}» names a screen «${s}» the map does not have`);
  for (const s of map.screens) {
    for (const r of s.roles) if (!roles.has(r)) out.push(`the screen «${s.id}» names a role «${r}» the product does not have`);
    for (const f of s.flows) if (!map.flows.some((x) => x.id === f)) out.push(`the screen «${s.id}» names a flow «${f}» the map does not have`);
    if (!modules.has(s.module)) out.push(`the screen «${s.id}» names a module «${s.module}» the product does not have`);
    for (const c of [...s.reads, ...s.writes]) if (!map.routes.some((r) => r.call === c)) out.push(`the screen «${s.id}» names ${c}, which is no route of the map`);
    const seen = new Set<string>();
    for (const st of s.states) {
      if (!/^[a-z0-9-]+$/.test(st.id) || seen.has(st.id)) out.push(`the screen «${s.id}» has a state «${st.id}» whose id is not one of its own (small letters, digits and «-», once each)`);
      seen.add(st.id);
      if (!st.en?.trim() || !/[\u0600-\u06FF]/.test(st.ar ?? "")) out.push(`the screen «${s.id}»'s state «${st.id}» wants its English and its Arabic`);
    }
  }
  return out;
}
