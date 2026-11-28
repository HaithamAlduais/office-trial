// The orders' sketches: brain/orders/<issue>/sketch.json (what to draw), sketch.md (the order in words) and
// pictures/ (made by office/sketch/sketch.mjs). A sketch is data, not code: a tree of the product's own parts and of its
// screens' views, with made-up data. It is drawn by the product's own components (sketch.tsx), so it looks as the
// product would; and since it runs no code, any agent may write one.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { problemsOf } from "../schema.ts";
import { WORDS } from "../words.ts";
import { brainDir, readJson, readText } from "./place.ts";

export type Text = string | { en: string; ar: string } | { word: string };
export type PartNode =
  | { part: "Card"; title?: Text; children?: SketchNode[] }
  | { part: "Badge"; state: "new" | "accepted" | "closed"; text: Text }
  | { part: "Button"; variant?: "primary" | "secondary" | "quiet"; text: Text; disabled?: boolean }
  | { part: "Field"; label: Text; hint?: Text; error?: Text; control?: "input" | "textarea" | "select"; value?: Text }
  | { part: "PageHeader"; title: Text; lead?: Text }
  | { part: "Row" | "Stack"; children: SketchNode[] }
  | { part: "Text"; text: Text; muted?: boolean; small?: boolean }
  | { part: "Note"; text: Text; danger?: boolean };
export type ViewNode =
  | { view: "InboxList"; items: unknown[] }
  | { view: "Item"; item: unknown; may: { decide: boolean; accept: boolean; close: boolean } };
export type SketchNode = PartNode | ViewNode;

export type SketchScreen = { screen: string; state: string; say?: Text; today: SketchNode[]; sketch: SketchNode[] };
/** A screen of the map and its states' ids (map.ts screenKeys). */
export type ScreenKey = { id: string; states: string[] };

/** A picture's name, <screenId>.<state>.<before|after>.<390|1280>.<lang>.png, read; null when it is not one. */
export function pictureOf(file: string): { screen: string; state: string; when: "before" | "after"; width: 390 | 1280; lang: string } | null {
  const m = /^([a-z0-9-]+)\.([a-z0-9-]+)\.(before|after)\.(390|1280)\.([a-z]{2})\.png$/.exec(file);
  return m ? { screen: m[1], state: m[2], when: m[3] as "before" | "after", width: Number(m[4]) as 390 | 1280, lang: m[5] } : null;
}
export type Sketch = {
  issue: number;
  version: number;
  title: { en: string; ar: string };
  kind: "screens" | "note";
  screens?: SketchScreen[];
  note?: { before: Text; after: Text };
};

export const PARTS = ["Card", "Badge", "Button", "Field", "PageHeader", "Row", "Stack", "Text", "Note"] as const;
export const VIEWS = ["InboxList", "Item"] as const;

function textProblems(t: unknown, where: string): string[] {
  if (typeof t === "string") return t.trim() ? [] : [`${where}: an empty text`];
  if (t && typeof t === "object" && "word" in t) return (t as { word: string }).word in WORDS.en ? [] : [`${where}: no word «${(t as { word: string }).word}»`];
  if (t && typeof t === "object" && "en" in t && "ar" in t) {
    const b = t as { en: unknown; ar: unknown };
    return typeof b.en === "string" && b.en.trim() && typeof b.ar === "string" && /[؀-ۿ]/.test(b.ar) ? [] : [`${where}: a text wants its English and its Arabic`];
  }
  return [`${where}: not a text`];
}

function nodeProblems(node: unknown, where: string): string[] {
  if (!node || typeof node !== "object") return [`${where}: not a part`];
  const n = node as Record<string, unknown>;
  const out: string[] = [];
  if ("view" in n) {
    if (n.view === "InboxList") {
      if (!Array.isArray(n.items)) return [`${where}: InboxList wants its items`];
      n.items.forEach((item, i) => out.push(...problemsOf("feedback", item).map((p) => `${where}.items[${i}]: ${p}`)));
    } else if (n.view === "Item") {
      out.push(...problemsOf("feedback", n.item).map((p) => `${where}.item: ${p}`));
      const may = n.may as Record<string, unknown> | undefined;
      if (!may || !["decide", "accept", "close"].every((k) => typeof may[k] === "boolean")) out.push(`${where}: Item wants may.decide, may.accept and may.close`);
    } else out.push(`${where}: no view «${String(n.view)}» (the views: ${VIEWS.join(", ")})`);
    return out;
  }
  if (!PARTS.includes(n.part as (typeof PARTS)[number])) return [`${where}: no part «${String(n.part)}» (the parts: ${PARTS.join(", ")})`];
  for (const key of ["title", "text", "label", "hint", "error", "value", "lead"]) if (key in n) out.push(...textProblems(n[key], `${where}.${key}`));
  if (n.part === "Badge" && !["new", "accepted", "closed"].includes(n.state as string)) out.push(`${where}: a Badge's state is new, accepted or closed`);
  if ("children" in n) {
    if (!Array.isArray(n.children)) out.push(`${where}: children are a list`);
    else n.children.forEach((c, i) => out.push(...nodeProblems(c, `${where}.children[${i}]`)));
  }
  return out;
}

/** What is wrong with a sketch: nothing when it can be drawn. `screens`: the map's screen ids. */
export function problemsOfSketch(sketch: unknown, issue: number, screens: ScreenKey[]): string[] {
  if (!sketch || typeof sketch !== "object") return ["not a sketch"];
  const s = sketch as Sketch;
  const out: string[] = [];
  if (s.issue !== issue) out.push(`its issue is ${String(s.issue)}, in the folder of ${issue}`);
  if (!Number.isInteger(s.version) || s.version < 1) out.push("its version is a whole number from 1");
  out.push(...textProblems(s.title, "title"));
  if (s.kind === "note") {
    if (!s.note) out.push("a note wants before and after");
    else out.push(...textProblems(s.note.before, "note.before"), ...textProblems(s.note.after, "note.after"));
  } else if (s.kind === "screens") {
    if (!Array.isArray(s.screens) || !s.screens.length) out.push("a sketch of screens wants at least one screen");
    else
      s.screens.forEach((sc, i) => {
        const key = screens.find((k) => k.id === sc.screen);
        if (!key) out.push(`screens[${i}]: no screen «${sc.screen}» in the map`);
        else if (!key.states.includes(sc.state)) out.push(`screens[${i}]: the screen «${sc.screen}» has no state «${String(sc.state)}» (its states: ${key.states.join(", ")})`);
        if (sc.say !== undefined) out.push(...textProblems(sc.say, `screens[${i}].say`));
        for (const which of ["today", "sketch"] as const) {
          if (!Array.isArray(sc[which])) out.push(`screens[${i}].${which} is a list of parts`);
          else sc[which].forEach((node, j) => out.push(...nodeProblems(node, `screens[${i}].${which}[${j}]`)));
        }
      });
  } else out.push("its kind is «screens» or «note»");
  return out;
}

export type Order = { n: number; sketch: Sketch | null; words: string | null; pictures: string[]; problems: string[] };

const ordersDir = () => join(brainDir(), "orders");

/** One order's folder, read; null when there is none. */
export function readOrder(n: number, screens: ScreenKey[]): Order | null {
  const dir = join(ordersDir(), String(n));
  if (!Number.isInteger(n) || n < 1 || !existsSync(dir)) return null;
  let sketch: Sketch | null = null;
  let problems: string[] = [];
  try {
    sketch = readJson<Sketch>(join(dir, "sketch.json"));
    problems = sketch ? problemsOfSketch(sketch, n, screens) : ["it has no sketch.json"];
  } catch (error) {
    problems = [`its sketch.json is not JSON: ${(error as Error).message}`];
  }
  const picturesDir = join(dir, "pictures");
  const pictures = existsSync(picturesDir) ? readdirSync(picturesDir).filter((f) => /\.png$/.test(f)).sort() : [];
  return { n, sketch: problems.length ? null : sketch, words: readText(join(dir, "sketch.md")), pictures, problems };
}

/** Every order with a folder, by issue number. */
export function listOrders(screens: ScreenKey[]): Order[] {
  if (!existsSync(ordersDir())) return [];
  return readdirSync(ordersDir())
    .filter((name) => /^\d+$/.test(name))
    .map(Number)
    .sort((a, b) => a - b)
    .map((n) => readOrder(n, screens))
    .filter((o): o is Order => o !== null);
}
