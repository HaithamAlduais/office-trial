#!/usr/bin/env node
// The Brain's program (Appendix G, section 11), run inside a product as part of its own build and its own checks:
// (One of two hand-kept files of the bundle, with brain.js: this one runs in Node, brain.js in the browser; neither is
// built from the other, and each is tested on its own in brain.test.mjs.)
//
//   node brain-ui/brain.mjs generate [--data]   brain/map.json (committed), and the pages' data in <app>/.brain/data/
//                                               (never committed; written only where BRAIN_ROUTE=1 or with --data,
//                                               and taken away otherwise, so a live build holds none)
//   node brain-ui/brain.mjs check [--strict]    office/brain: the committed map is the one the code gives now, every
//                                               table and column has its note in brain/db.md, every journey's screen
//                                               is a screen, every screen has its names; one line, passed or failed
//   node brain-ui/brain.mjs shots [<id>…]       the pictures brain/shots/<screenId>.<role>.<390|1280>.<lang>.png, from
//                                               the built product, each screen as each role that opens it
//
// One file, no package. It reads the product's router (Next's app/ folder), brain/journeys.md, the kit's index named
// in brain/design.md, brain/ and git. What the code cannot say (who may open a screen, its names, its states, the
// tables of a schema that is not SQL, the back end's routes and who may call them) the product says in its readers:
// <readers>/<name>.(mjs|ts), whose default export is (root) => data; <readers> is brain/office.json's «readers»,
// brain/readers by default. A reader that is missing or fails is said plainly, as notRead, and never guessed.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, posix, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomBytes } from "node:crypto";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const VERSION = readFileSync(join(HERE, "VERSION"), "utf8").trim();
const slashed = (p) => p.split(sep).join("/");
const read = (p) => {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
};
const SKIP = new Set(["node_modules", ".git", ".next", ".brain", "test-results", "playwright-report", "film", ".data", "e2e-base", "tests-base"]);

function git(root, args) {
  try {
    return execFileSync("git", ["-c", "core.quotePath=false", ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/** The repository's files, as paths from its root: what git tracks and what it would add (never what it ignores),
 *  so a build, a test run or an install changes nothing here. Without git: every file but the built and installed. */
export function filesOf(root) {
  const listed = git(root, ["ls-files", "--cached", "--others", "--exclude-standard"]);
  if (listed !== null) return listed.split("\n").filter((f) => f && existsSync(join(root, f)) && !f.split("/").some((p) => SKIP.has(p))).sort();
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else out.push(slashed(relative(root, full)));
    }
  };
  walk(root);
  return out.sort();
}

// ── where things are ─────────────────────────────────────────────────────────────────────────────────────────────────

const plain = (p) => typeof p === "string" && p.trim() && !isAbsolute(p) && !p.split(/[\\/]/).includes("..");
/** A folder of the repository as one plain form: forward slashes, no «./», no trailing slash; «.» for the root. Null
 *  when it leaves the repository or holds anything but letters, digits, «_», «-», «.» and «/». The one rule for a
 *  folder that settings name: this program and the office's connect both use it, so what one refuses the other never
 *  reads (the second audit of #252: a readers folder connect refused was still imported here). */
export function folderOf(p) {
  const raw = String(p ?? "").trim().replace(/\\/g, "/");
  if (!raw || /^[a-zA-Z]:/.test(raw) || raw.startsWith("/")) return null;
  const n = posix.normalize(raw).replace(/\/+$/, "").replace(/^\.\//, "") || ".";
  if (n === ".." || n.startsWith("../") || !/^[\w./-]+$/.test(n)) return null;
  return n;
}
/** The first link at `rel` or on its way there, from the repository's root, as its path ("" when none). */
export function linkOn(root, rel) {
  let at = root;
  for (const part of rel.split("/").filter((x) => x && x !== ".")) {
    at = join(at, part);
    let st;
    try {
      st = lstatSync(at);
    } catch {
      return "";
    }
    if (st.isSymbolicLink()) return relative(root, at).split(sep).join("/");
  }
  return "";
}
export function office(root) {
  let o = {};
  try {
    o = JSON.parse(read(join(root, "brain", "office.json")) ?? "{}");
  } catch {
    o = {};
  }
  return {
    repo: o.repo ?? "",
    testBranch: o.testBranch ?? "test",
    testSite: o.testSite ?? "",
    app: folderOf(o.app) ?? "product",
    // a readers folder that is not a plain folder is never read: its code is never imported
    readers: folderOf(o.readers) ?? "brain/readers",
    refused: ["app", "readers"].filter((k) => o[k] !== undefined && folderOf(o[k]) === null),
    // the markdown files /brain/md shows: paths, a folder ending in «/»; none named, every one of the repository
    md: Array.isArray(o.md) ? o.md.filter(plain) : null,
  };
}
export const appDir = (root) => join(root, office(root).app);
export const dataDir = (root) => join(appDir(root), ".brain", "data");

// ── the router: Next on disk ─────────────────────────────────────────────────────────────────────────────────────────

/** A screen's id: its path in camelCase, «home» for «/». */
export function idOf(path) {
  if (path === "/") return "home";
  const words = path
    .split("/")
    .filter(Boolean)
    .flatMap((part) => part.replace(/^\[+(\.{3})?|\]+$/g, "").replace(/^:/, "").split(/[-_]/))
    .filter(Boolean);
  return words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase())).join("");
}

/** The screens of a Next app: every page under app/ (or src/app/) of the app, the Brain's own folder left out, (group)
 *  and @slot folders dropped from the path. Each: { id, path, file, query }. */
export function nextScreens(root, files = filesOf(root)) {
  const app = office(root).app;
  const base = [`${app}/app/`, `${app}/src/app/`].map((p) => p.replace(/^\.\//, "")).find((p) => files.some((f) => f.startsWith(p)));
  if (!base) return [];
  return files
    .filter((f) => f.startsWith(base) && /\/page\.(tsx|jsx|ts|js|mdx)$/.test(f))
    .map((file) => {
      const parts = file.slice(base.length).split("/").slice(0, -1);
      if (parts[0] === "brain") return null;
      const path = `/${parts.filter((p) => !/^\(.*\)$/.test(p) && !p.startsWith("@")).join("/")}`;
      const code = read(join(root, file)) ?? "";
      const query = /searchParams|useSearchParams/.test(code) ? [...new Set([...code.matchAll(/\.get\(\s*["'](\w+)["']\s*\)/g)].map((m) => m[1]))].sort() : [];
      return { id: idOf(path), path, file, query };
    })
    .filter(Boolean)
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** Where a page's code sends a person: href="/x", router.push("/x"), router.replace("/x"), and `/x/${…}` for a path
 *  with a parameter; read in the page's file and the parts it imports, three levels deep. */
export function codeArrows(root, screens) {
  const byPattern = screens.map((s) => ({ id: s.id, re: new RegExp(`^${s.path.replace(/\[[^\]]+\]/g, "[^/]+").replace(/\//g, "\\/")}$`) }));
  const target = (href) => byPattern.find((p) => p.re.test(href.replace(/\$\{[^}]+\}/g, "x")))?.id;
  const arrows = [];
  const seen = new Set();
  for (const s of screens) {
    const files = new Set();
    const visit = (file, depth) => {
      if (files.has(file) || depth > 3) return;
      files.add(file);
      for (const m of (read(file) ?? "").matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)) {
        const next = join(dirname(file), m[1]);
        const found = [next, `${next}.tsx`, `${next}.ts`, `${next}.jsx`, `${next}.js`].find((f) => existsSync(f) && statSync(f).isFile());
        if (found && /\.(tsx|jsx)$/.test(found)) visit(found, depth + 1);
      }
    };
    visit(join(root, s.file), 0);
    for (const f of files) {
      for (const m of (read(f) ?? "").matchAll(/(?:href=\{?|\.push\(|\.replace\()\s*["'`](\/[^"'`]*)["'`]/g)) {
        const to = target(m[1].split("?")[0]);
        const key = `${s.id}>${to}`;
        if (to && to !== s.id && !seen.has(key)) {
          seen.add(key);
          arrows.push({ from: s.id, to, label: m[1], kind: "code" });
        }
      }
    }
  }
  return arrows;
}

// ── brain/journeys.md ────────────────────────────────────────────────────────────────────────────────────────────────

const cellsOf = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const unquote = (s) => s.replace(/^`|`$/g, "").trim();

/** brain/journeys.md, read: «## <id> · <title> — <role>» with a table of steps, and «## Arrows that are meant». A
 *  screen is named by its id or its path. */
export function readJourneys(text, screens) {
  const idFor = (cell) => {
    const v = unquote(cell);
    return screens.find((s) => s.id === v || s.path === v)?.id ?? (v.startsWith("/") ? idOf(v) : v);
  };
  const journeys = [];
  const arrows = [];
  let current = null;
  let meant = false;
  for (const line of String(text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const head = /^##\s+([\w.]+)\s+·\s+(.+?)\s+—\s+(\S+)\s*$/.exec(line);
    if (head) {
      current = { id: head[1], group: head[1].split(".")[0], title: head[2], role: head[3], steps: [] };
      journeys.push(current);
      meant = false;
      continue;
    }
    if (/^##\s/.test(line)) {
      current = null;
      meant = /^##\s+Arrows that are meant/i.test(line);
      continue;
    }
    if (!/^\s*\|/.test(line) || /^\s*\|\s*:?-{2,}/.test(line)) continue;
    const c = cellsOf(line);
    if (current && /^\d+$/.test(c[0])) {
      const none = (x) => !x || x === "—" || x === "-";
      current.steps.push({ n: Number(c[0]), who: c[1], screen: idFor(c[2]), element: c[3] ?? "", feature: none(c[4]) ? null : c[4], next: none(c[5]) ? null : idFor(c[5]) });
    } else if (meant && c.length >= 3 && c[0] !== "from") {
      arrows.push({ from: idFor(c[0]), to: idFor(c[1]), label: c[2], kind: "brain" });
    }
  }
  return { journeys, arrows };
}

// ── the rest of brain/ and the repository ────────────────────────────────────────────────────────────────────────────

const titleOf = (text, fallback) => /^#\s+(.+)$/m.exec(text ?? "")?.[1]?.trim() ?? fallback;
const doc = (root, path) => {
  const text = read(join(root, path)) ?? "";
  return { path, title: titleOf(text, path), text };
};

/** The notes of a folder of brain/, one file each (its README left out). */
export const notes = (root, files, folder) => files.filter((f) => f.startsWith(`${folder}/`) && f.endsWith(".md") && !f.endsWith("/README.md")).map((f) => doc(root, f));

/** brain/decisions/NNNN-*.md, newest first, with every file that cites each one's four-digit number. */
export function decisions(root, files) {
  const list = files
    .filter((f) => /^brain\/decisions\/\d{4}-[^/]*\.md$/.test(f))
    .map((file) => {
      const text = read(join(root, file)) ?? "";
      const id = /\/(\d{4})-/.exec(file)[1];
      const replaced = /replaced by (\d{4})/i.exec(text)?.[1];
      return { id, file, title: titleOf(text, id), status: replaced ? `replaced by ${replaced}` : "taken", date: /(\d{4}-\d\d-\d\d)/.exec(text)?.[1] ?? "", text, touches: { files: [] } };
    })
    .sort((a, b) => (a.id === "0000" ? -1 : b.id === "0000" ? 1 : b.id.localeCompare(a.id)));
  const texts = files.filter((f) => /\.(md|ts|tsx|js|mjs|json)$/.test(f) && !f.startsWith("brain/decisions/") && f !== "brain/map.json").map((f) => [f, read(join(root, f)) ?? ""]);
  for (const d of list) d.touches.files = texts.filter(([, t]) => new RegExp(`\\b(?:decision|decisions/)\\s*#?${d.id}\\b`, "i").test(t)).map(([f]) => f);
  return list;
}

/** The folder tree two levels deep, with the number of files under each folder. */
export function structure(files) {
  const node = (name) => ({ name, files: 0, kids: [] });
  const top = new Map();
  for (const f of files) {
    const parts = f.split("/");
    if (parts.length < 2) continue;
    const a = top.get(parts[0]) ?? top.set(parts[0], node(parts[0])).get(parts[0]);
    a.files += 1;
    if (parts.length > 2) {
      let b = a.kids.find((k) => k.name === parts[1]);
      if (!b) a.kids.push((b = node(parts[1])));
      b.files += 1;
    }
  }
  const sorted = (list) => list.sort((x, y) => x.name.localeCompare(y.name)).map((x) => ({ ...x, kids: sorted(x.kids) }));
  return sorted([...top.values()]);
}

/** The kit: its index file, named in brain/design.md («Kit index: `path`»), else the usual places; its gallery parts
 *  from brain/design.samples.json ([{part, covers, journey}]). */
export function components(root, files) {
  const named = /Kit index:\s*`([^`]+)`/.exec(read(join(root, "brain", "design.md")) ?? "")?.[1];
  const app = office(root).app;
  const index = [named, ...["packages/ui/src/index.ts", "packages/ui/src/index.tsx", "src/components/index.ts", "components/index.ts"].map((p) => `${app}/${p}`)].find((p) => p && files.includes(p));
  if (!index) return { index: null, list: [], parts: [], notRead: "no kit index: name it in brain/design.md as «Kit index: `path`»" };
  const code = read(join(root, index)) ?? "";
  const names = [...new Set([...code.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+([A-Z]\w*)/g), ...code.matchAll(/export\s*\{([^}]+)\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop())).filter((n) => /^[A-Z]/.test(n)))];
  let parts = [];
  try {
    parts = JSON.parse(read(join(root, "brain", "design.samples.json")) ?? "[]");
  } catch {
    parts = [];
  }
  const users = files.filter((f) => f.startsWith(`${app}/`) && /\.(tsx|jsx)$/.test(f) && f !== index).map((f) => [f, read(join(root, f)) ?? ""]);
  const list = names.map((name) => {
    const by = users.filter(([, t]) => new RegExp(`<${name}\\b`).test(t)).map(([f]) => f);
    return { name, file: index, native: files.includes(index.replace(/\.(tsx?|jsx?)$/, ".native.$1")), part: parts.find((p) => p.covers?.includes(name))?.part ?? null, files: by };
  });
  return { index, list, parts };
}

/** brain/rules.md's table: each rule with its code and its test, and whether that test is there. */
export function rules(root, files) {
  const text = read(join(root, "brain", "rules.md")) ?? "";
  const out = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!/^\s*\|/.test(line) || /^\s*\|\s*:?-{2,}/.test(line)) continue;
    const c = cellsOf(line);
    if (!/^\d+$/.test(c[0])) continue;
    const ticks = [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const test = ticks.find((t) => /\.(test|spec)\.\w+$/.test(t)) ?? null;
    out.push({ n: Number(c[0]), says: c[1], code: ticks.find((t) => !/\.(test|spec)\.\w+$/.test(t) && !t.includes("/")) ?? null, test, tested: Boolean(test && files.includes(test)) });
  }
  return out;
}

/** An order's picture: [v<k>/][pictures/]<screenId>.<state>.<before|after>.<390|1280>.<lang>.png, anywhere in its folder. */
export const ORDER_PICTURE = /^(?:v(\d+)\/)?(?:pictures\/)?([A-Za-z0-9-]+)\.([a-z0-9-]+)\.(before|after)\.(390|1280)\.([a-z]{2})\.png$/;

/** Every order with a folder brain/orders/<n>/: its sketch, its words, its versions and its pictures. */
export function orders(root, files) {
  const ns = [...new Set(files.map((f) => /^brain\/orders\/(\d+)\//.exec(f)?.[1]).filter(Boolean))].map(Number).sort((a, b) => a - b);
  return ns.map((n) => {
    const dir = `brain/orders/${n}/`;
    const json = (file) => {
      try {
        return JSON.parse(read(join(root, ...`${dir}${file}`.split("/"))) ?? "null");
      } catch {
        return null;
      }
    };
    const sketch = json("sketch.json");
    const words = read(join(root, "brain", "orders", String(n), "sketch.md"));
    // its title: the first heading of sketch.md, without a «(round N)» at its end
    const heading = titleOf(words, "").replace(/\s*\(round \d+\)\s*$/, "").trim();
    const line = (name) => new RegExp(`^${name}:\\s*(.+)$`, "m").exec(words ?? "")?.[1]?.trim() ?? null;
    const own = files.filter((f) => f.startsWith(dir)).map((f) => f.slice(dir.length));
    const pictures = own
      .map((f) => [f, ORDER_PICTURE.exec(f)])
      .filter(([, m]) => m)
      .map(([f, m]) => ({ file: `${dir}${f}`, v: m[1] ? Number(m[1]) : 1, screen: m[2], state: m[3], view: m[4], width: Number(m[5]), lang: m[6] }));
    const vs = [...new Set([1, ...own.map((f) => /^v(\d+)\//.exec(f)?.[1]).filter(Boolean).map(Number)])].sort((a, b) => a - b);
    const title = sketch?.title && typeof sketch.title === "object" ? sketch.title : sketch?.title ? { en: sketch.title, ar: sketch.title } : null;
    // the real screens it touches: those its sketch's screens replace and the real ends of its arrows; an order drawn
    // the older way (a picture per real screen) touches the screens of its pictures
    const ownScreens = new Set((sketch?.screens ?? []).map((s) => s.id).filter(Boolean));
    const touched = ownScreens.size
      ? [...new Set([...sketch.screens.map((s) => s.replaces), ...(sketch.arrows ?? []).flatMap((a) => [a.from, a.to]).filter((x) => !ownScreens.has(x))].filter(Boolean))]
      : [...new Set([...(sketch?.screens ?? []).map((s) => s.screen ?? null), ...pictures.map((p) => p.screen)].filter(Boolean))];
    return {
      n,
      title: title ?? (heading ? { en: heading, ar: heading } : null),
      kind: sketch?.kind ?? line("Kind"),
      round: Number(line("Round") ?? 1) || 1,
      base: line("Base"),
      version: vs.length,
      versions: vs.map((v) => ({ v, line: sketch?.versions?.find?.((x) => x.v === v)?.line ?? null })),
      screensTouched: touched,
      sketch,
      // the saved pages a sketch may hold (a change on an existing screen): opened sandboxed, never with the site's origin
      pages: own.filter((f) => /\.html$/.test(f)).map((f) => `${dir}${f}`),
      words,
      pictures,
    };
  });
}

/** The last six commits of each screen's file, each with the issue it names. */
export function versions(root, screens) {
  const out = {};
  for (const s of screens) {
    out[s.id] = (git(root, ["log", "-6", "--format=%H%x1f%ad%x1f%s", "--date=short", "--", s.file]) ?? "")
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        const [sha, date, subject] = l.split("\x1f");
        const issue = /#(\d+)/.exec(subject)?.[1];
        return { sha, date, subject, issue: issue ? Number(issue) : null };
      });
  }
  return out;
}

/** A product's own reader, <readers>/<name>.(mjs|js|ts): its default export, called with the repository's root. */
export async function reader(root, name) {
  const dir = join(root, office(root).readers);
  const file = ["mjs", "js", "ts"].map((x) => join(dir, `${name}.${x}`)).find((f) => existsSync(f));
  if (!file) return { notRead: `no reader ${slashed(relative(root, join(dir, name)))}.(mjs|ts)` };
  try {
    const mod = await import(pathToFileURL(file).href);
    return (await mod.default(root)) ?? { notRead: `the reader ${slashed(relative(root, file))} gave nothing` };
  } catch (error) {
    return { notRead: `the reader ${slashed(relative(root, file))} failed: ${error.message}` };
  }
}

// ── generate ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const shotOf = (file) => {
  const m = /^([\w-]+)\.([\w-]+)\.(390|1280)\.([a-z]{2})\.(png|jpg)$/.exec(file);
  return m ? { screen: m[1], role: m[2], width: Number(m[3]), lang: m[4], file: `brain/shots/${file}`, record: `brain/shots/${file}.json` } : null;
};

/** The map (committed: nothing in it changes with a commit alone) and the pages' data (never committed). */
export async function build(root) {
  // the map itself is one of the repository's files once it is written: counted the same before and after
  const files = [...new Set([...filesOf(root), "brain/map.json"])].sort();
  const o = office(root);
  const facts = await reader(root, "screens");
  const roleFile = await reader(root, "roles");
  const api = await reader(root, "api");
  const db = await reader(root, "db");
  // the screens: the product's own list where its reader gives one (a router of its own, with ids of its own); else
  // Next's pages on disk, with what the reader adds by path
  const found = Array.isArray(facts.list) ? facts.list : nextScreens(root, files);
  const screens = found.map((s) => {
    const f = { ...(facts.screens?.[s.path] ?? {}), ...s };
    return {
      id: s.id,
      path: s.path,
      module: f.module ?? (s.path.split("/")[1] || "home"),
      screen: f.screen ?? s.id,
      file: f.file ?? null,
      roles: f.roles?.length ? f.roles : ["public"],
      query: f.query ?? [],
      flows: [],
      // a screen only developers see (a dev route, the Brain itself): drawn on no map, taken in no picture
      dev: Boolean(f.dev),
      known: "from-code",
      names: f.names ?? null,
      states: f.states ?? [],
      sample: f.sample ?? null,
    };
  });
  const routers = [`${o.app}/app/brain/`, `${o.app}/src/app/brain/`].map((p) => p.replace(/^\.\//, ""));
  const own = files.find((f) => routers.some((r) => f.startsWith(r)) && /\/route\.ts$/.test(f) && f.includes("[[...slug]]"));
  if (own) screens.push({ id: "brain", path: "/brain", module: "brain", screen: "brain", file: own, roles: ["public"], query: [], flows: [], dev: true, known: "from-code", names: { en: "The Brain", ar: "الدماغ" }, states: [], sample: null });
  // the journeys: brain/journeys.md, or the product's own reader of its journeys where it keeps them otherwise
  const journeyFile = read(join(root, "brain", "journeys.md"));
  const told = journeyFile === null ? await reader(root, "journeys") : null;
  const { journeys, arrows: meant } = journeyFile !== null ? readJourneys(journeyFile, screens) : { journeys: told.journeys ?? [], arrows: told.arrows ?? [] };
  for (const j of journeys) for (const st of j.steps) screens.find((s) => s.id === st.screen)?.flows.push(j.id);
  for (const s of screens) s.flows = [...new Set(s.flows)];
  // the arrows: the meant ones, then the ones in the code; a pair that is both is written once, as meant, in the code
  const fromCode = Array.isArray(facts.arrows) ? facts.arrows.map((x) => ({ ...x, kind: "code" })) : codeArrows(root, found);
  const arrows = [
    ...meant.map((m) => ({ ...m, known: "by-a-person", inCode: fromCode.some((c) => c.from === m.from && c.to === m.to) })),
    ...fromCode.filter((c) => !meant.some((m) => m.from === c.from && m.to === c.to)).map((c) => ({ ...c, known: "from-code", inCode: true })),
  ];
  const used = new Set(screens.filter((s) => !s.dev).flatMap((s) => s.roles));
  const roles = [...(roleFile.roles ?? []).map((r) => r.id).filter((r) => used.has(r)), ...["public", "no-role"].filter((r) => used.has(r))];
  const endpoints = api.endpoints ?? [];
  const onScreens = (key) => journeys.flatMap((j) => j.steps.filter((x) => x.feature === key).map((x) => x.screen)).filter((v, i, a) => v && a.indexOf(v) === i);
  // the features: a product's own (contracts, Appendix G 10.1), or its back end's routes as features
  const features =
    api.features && typeof api.features === "object"
      ? api.features
      : Object.fromEntries(endpoints.map((e) => [`${e.method} ${e.path}`, { kind: e.method === "GET" ? "read" : "action", name: `${e.method} ${e.path}`, module: e.module, file: e.file, roles: e.roles, ai: e.ai, rules: e.rules ?? [], answers: e.answers ?? [], tests: e.tests ?? [], writes: [], reads: [], calls: [], decisions: [], screens: onScreens(`${e.method} ${e.path}`) }]));
  const modules = {};
  for (const s of screens.filter((x) => !x.dev)) {
    const m = (modules[s.module] ??= { line: facts.modules?.[s.module]?.line ?? "", names: facts.modules?.[s.module]?.names ?? null, screens: [], features: [], sql: [] });
    m.screens.push(s.id);
  }
  for (const [key, f] of Object.entries(features)) {
    const homes = f.module ? [f.module] : f.screens.map((s) => screens.find((x) => x.id === s)?.module);
    for (const m of homes) if (modules[m]) modules[m].features.push(key);
  }
  for (const m of Object.values(modules)) m.features = [...new Set(m.features)].sort();
  const realIds = new Set(screens.map((s) => s.id));
  const orderList = orders(root, files).map((o) => ({ ...o, screensTouched: o.screensTouched.filter((x) => realIds.has(x)) }));
  const shots = files.filter((f) => f.startsWith("brain/shots/")).map((f) => shotOf(f.slice("brain/shots/".length))).filter(Boolean);
  const decided = decisions(root, files);
  const tables = db.tables ?? {};
  const map = {
    $generated: "GENERATED by brain generate from the router, brain/journeys.md, the kit, the product's readers and brain/. Do not edit; run it again.",
    start: screens.find((s) => s.path === (facts.start ?? "/"))?.id ?? screens[0]?.id ?? null,
    roles,
    screens,
    arrows,
    journeys,
    components: components(root, files),
    modules,
    features,
    tables,
    functions: db.functions ?? {},
    shots,
    decisions: decided.map(({ text: _text, ...d }) => d),
    checks: api.checks ?? {
      features: Object.keys(features).length,
      tested: Object.values(features).filter((f) => f.tests?.length).length,
      untested: Object.entries(features).filter(([, f]) => !f.tests?.length).map(([k]) => k),
      e2e: files.filter((f) => f.startsWith(`${o.app}/e2e/`) && /\.spec\.(ts|js)$/.test(f)),
      commands: ["npm run checks"],
    },
    structure: structure(files),
    db: { migrations: db.migrations ?? [], schemas: db.schemas ?? (Object.keys(tables).length ? [`${o.readers}/db`] : []), functions: Object.keys(db.functions ?? {}) },
  };
  // what is committed: only what changes when a screen changes (its route, roles, file, names, states, its arrows).
  // Everything else (journeys, features, tables, decisions, pictures, structure) is read again at each build into the
  // pages' data, never committed, so no one's change to those makes the committed map stale.
  const committed = {
    $generated: "GENERATED by `node brain-ui/brain.mjs generate` from the router and the product's readers: the screens and their arrows only. Do not edit; run it again.",
    start: map.start,
    roles,
    screens: screens.map(({ flows: _flows, ...s }) => s),
    arrows: arrows.filter((x) => x.kind === "code" || x.inCode),
  };
  const allowed = (f) => !o.md || o.md.some((m) => (m.endsWith("/") ? f.startsWith(m) : f === m));
  const sha = git(root, ["rev-parse", "HEAD"]);
  const data = {
    // the pages' copy of the map leaves out what other files hold (the SQL functions, the decisions' index): lighter to load
    "map.json": { ...map, functions: {}, decisions: map.decisions.map(({ id, title, status, date }) => ({ id, title, status, date, touches: { files: [] } })) },
    // the front's one line, without the map
    "checks.json": { features: map.checks.features, tested: map.checks.tested },
    "site.json": { product: facts.product ?? null, languages: facts.languages ?? ["en"], repo: o.repo, testBranch: o.testBranch, testSite: o.testSite, notRead: facts.notRead ?? null },
    "orders.json": { orders: orderList },
    "md.json": files.filter((f) => f.endsWith(".md") && allowed(f)).map((f) => doc(root, f)),
    "decisions.json": decided,
    "memory.json": notes(root, files, "brain/memory"),
    "skills.json": notes(root, files, "brain/skills"),
    "rules.json": { text: read(join(root, "brain", "rules.md")) ?? "", rules: rules(root, files) },
    "goals.json": { text: read(join(root, "brain", "goals.md")) },
    "test-site.json": { text: read(join(root, "brain", "test-site.md")) },
    "design.json": { text: read(join(root, "brain", "design.md")) ?? "" },
    "db.json": { tables, functions: db.functions ?? {}, db: map.db, written: read(join(root, "brain", "db.md")) !== null, why: dbNotes(read(join(root, "brain", "db.md"))), about: dbAbout(read(join(root, "brain", "db.md"))), notRead: db.notRead ?? null },
    "api.json": { endpoints, features: Object.keys(features).length, notRead: api.notRead ?? null },
    "roles.json": { roles: roleFile.roles ?? [], gate: roleFile.gate ?? null, notRead: roleFile.notRead ?? null },
    "versions.json": versions(root, screens),
    "version.json": { sha, branch: git(root, ["rev-parse", "--abbrev-ref", "HEAD"]), release: git(root, ["describe", "--tags", "--abbrev=0", "--match", "v[0-9]*"]) || null, built: new Date().toISOString(), brainUi: VERSION },
  };
  return { map, committed, data };
}

export const mapText = (map) => `${JSON.stringify(map, null, 2)}\n`;

/** Writes brain/map.json (unless `map: false`: a build never rewrites it), and the pages' data where it is wanted;
 *  without it, takes the data away. */
export async function generate(root, { data: wanted = process.env.BRAIN_ROUTE === "1", map: writeMap = true } = {}) {
  // a link on the way to what is written or deleted is someone's own: nothing goes through it (the audit of #252)
  const app = office(root).app;
  for (const rel of [...(writeMap ? ["brain/map.json"] : []), `${app === "." ? "" : `${app}/`}.brain/data`]) {
    const link = linkOn(root, rel);
    if (link) throw new Error(`refused: ${link} is a link, so nothing is deleted or written through it (${rel})`);
  }
  const { map, committed, data } = await build(root);
  if (writeMap) writeFileSync(join(root, "brain", "map.json"), mapText(committed));
  const out = dataDir(root);
  rmSync(out, { recursive: true, force: true });
  if (wanted) {
    mkdirSync(out, { recursive: true });
    for (const [name, value] of Object.entries(data)) writeFileSync(join(out, name), JSON.stringify(value));
  }
  return { screens: map.screens.length, arrows: map.arrows.length, files: wanted ? Object.keys(data).length : 0, out };
}

// ── check: office/brain ──────────────────────────────────────────────────────────────────────────────────────────────

/** brain/db.md's notes: «## <table>», a line about it, then «- `column`: note». */
export function dbNotes(text) {
  const tables = {};
  let t = null;
  for (const line of String(text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const head = /^##\s+`?([\w.-]+)`?\s*$/.exec(line);
    if (head) {
      t = tables[head[1]] = { about: "", columns: {} };
      continue;
    }
    if (/^#/.test(line)) {
      t = null;
      continue;
    }
    const col = /^\s*-\s+`([\w-]+)`\s*:\s*(.+)$/.exec(line);
    if (t && col) t.columns[col[1]] = col[2].trim();
    else if (t && line.trim()) t.about = `${t.about} ${line.trim()}`.trim();
  }
  return tables;
}
const dbAbout = (text) => String(text ?? "").replace(/\r\n?/g, "\n").split(/\n##\s/)[0].replace(/^#.*\n/, "").trim();

/** Where the committed map and the code differ, one line each (none: they agree). */
export function mapDiff(committedText, fresh) {
  if (committedText === null) return ["brain/map.json is missing"];
  let committed;
  try {
    committed = JSON.parse(committedText);
  } catch {
    return ["brain/map.json is not JSON"];
  }
  const out = [];
  const ids = (m) => new Map((m.screens ?? []).map((s) => [s.id, s]));
  const a = ids(committed);
  const b = ids(fresh);
  for (const [id, s] of b) if (!a.has(id)) out.push(`brain/map.json: screen ${id} missing (the router has ${s.path})`);
  for (const [id, s] of a) if (!b.has(id)) out.push(`brain/map.json: screen ${id} (${s.path}) is no longer in the router`);
  const arrow = (x) => `${x.from}→${x.to}:${x.kind}`;
  const have = new Set((committed.arrows ?? []).map(arrow));
  for (const x of fresh.arrows ?? []) if (!have.has(arrow(x))) out.push(`brain/map.json: arrow ${x.from} → ${x.to} (${x.kind}) missing`);
  const now = new Set((fresh.arrows ?? []).map(arrow));
  for (const x of committed.arrows ?? []) if (!now.has(arrow(x))) out.push(`brain/map.json: arrow ${x.from} → ${x.to} (${x.kind}) is no longer there`);
  if (!out.length && committedText !== mapText(fresh)) {
    const key = Object.keys(fresh).find((k) => JSON.stringify(fresh[k]) !== JSON.stringify(committed[k])) ?? "its text";
    out.push(`brain/map.json differs from what brain generate writes now (${key})`);
  }
  return out;
}

/** office/brain. A stale Brain (the code moved on, a note is missing) is a warning that names what to run: it never
 *  fails someone else's change. A failure is a fault in the Brain's own files (a picture and its record). `strict` (the
 *  Brain's own pull requests) makes every warning a failure. */
export async function check(root, { strict = false } = {}) {
  const { warned, failed } = await review(root, { strict });
  return strict ? [...failed, ...warned] : failed;
}

export async function review(root, { strict = false } = {}) {
  const { map, committed, data } = await build(root);
  const failed = [];
  const lines = mapDiff(read(join(root, "brain", "map.json")), committed).map((l) => `${l}: run \`node brain-ui/brain.mjs generate\``);
  const db = data["db.json"];
  if (db.notRead) lines.push(`the data could not be read: ${db.notRead}`);
  // the notes of brain/db.md are held to the schema once the product writes that file (a product may not have it yet)
  for (const [name, t] of db.written ? Object.entries(db.tables) : []) {
    const note = db.why[name];
    if (!note) {
      lines.push(`brain/db.md: the table ${name} has no notes`);
      continue;
    }
    for (const c of t.columns) if (!note.columns[c.name]) lines.push(`brain/db.md: ${name}.${c.name} has no note`);
    for (const c of Object.keys(note.columns)) if (!t.columns.some((x) => x.name === c)) lines.push(`brain/db.md: a note for ${name}.${c}, which is no column`);
  }
  for (const name of db.written ? Object.keys(db.why) : []) if (!db.tables[name]) lines.push(`brain/db.md: notes for ${name}, which is no table`);
  const ids = new Set(map.screens.map((s) => s.id));
  for (const j of map.journeys) for (const st of j.steps) if (st.screen && !ids.has(st.screen)) lines.push(`brain/journeys.md: ${j.id} step ${st.n} names ${st.screen}, which is no screen`);
  for (const x of map.arrows) if (!ids.has(x.from) || !ids.has(x.to)) lines.push(`brain/journeys.md: the arrow ${x.from} → ${x.to} names no screen`);
  // a product that names its screens names every one of them, in each language
  const naming = map.screens.some((x) => !x.dev && x.names);
  for (const s of map.screens.filter((x) => !x.dev)) {
    if (naming && (!s.names?.en || !s.names?.ar)) lines.push(`the screen ${s.id} has no name in each language (${office(root).readers}/screens)`);
    const seen = new Set();
    for (const st of s.states) {
      if (!/^[a-z0-9-]+$/.test(st.id) || seen.has(st.id)) lines.push(`the screen ${s.id}: the state ${st.id} is not an id of its own`);
      seen.add(st.id);
      if (!st.en || !/[؀-ۿ]/.test(st.ar ?? "")) lines.push(`the screen ${s.id}: the state ${st.id} wants its English and its Arabic`);
    }
  }
  for (const r of ["screens", "roles", "api", "db"]) {
    const n = data[r === "screens" ? "site.json" : `${r}.json`].notRead;
    if (n && r !== "db") lines.push(n);
  }
  // every picture has its record beside it, every record its picture, and every record says the picture was taken
  // with only the product's own words and made-up data shown (Appendix G 11.4, 11.5)
  const shotFiles = filesOf(root).filter((f) => f.startsWith("brain/shots/"));
  for (const s of map.shots) {
    if (!shotFiles.includes(s.record)) failed.push(`brain/shots: ${s.file.slice(12)} has no record (${s.record.slice(12)})`);
    else {
      let r = null;
      try {
        r = JSON.parse(read(join(root, ...s.record.split("/"))) ?? "null");
      } catch {
        r = null;
      }
      if (!r?.madeUp) failed.push(`brain/shots: ${s.file.slice(12)} was not taken with only made-up data shown (no «madeUp» in its record): take it again with brain shots`);
    }
  }
  for (const f of shotFiles.filter((x) => x.endsWith(".json"))) if (!shotFiles.includes(f.slice(0, -5))) failed.push(`brain/shots: the record ${f.slice(12)} has no picture`);
  if (strict) for (const x of map.arrows.filter((a) => a.kind === "code")) lines.push(`brain/journeys.md does not name the arrow found in the code: ${x.from} → ${x.to} (${x.label})`);
  return { warned: lines, failed };
}

// ── shots ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const SIZES = { 390: { width: 390, height: 844 }, 1280: { width: 1280, height: 900 } };

/** What the reader names as the product's words and its made-up data, read from the repository's files. */
export function madeUpOf(root, spec) {
  if (!spec?.words?.length) throw new Error("the signin reader names no word files («madeUp.words»): a picture would show anything");
  const files = filesOf(root);
  const pick = (list) => files.filter((f) => list.some((x) => (x instanceof RegExp ? x.test(f) : x.endsWith("/") ? f.startsWith(x) : f === x)));
  const words = new Set();
  for (const f of pick(spec.words)) for (const w of (read(join(root, f)) ?? "").match(/\p{L}{2,}/gu) ?? []) words.add(w.toLowerCase());
  const data = pick(spec.data ?? []).map((f) => read(join(root, f)) ?? "").join("\n");
  return { words: [...words], data, said: `only the product's own words (${pick(spec.words).length} files) and its made-up data (${pick(spec.data ?? []).length} files) are shown; every other text and every uploaded picture is masked` };
}

/** Whether a text may be shown as it is in a picture: it is the product's own words (every run of letters is a word
 *  of its word files), or its made-up data (the text, or each number in it, is in the seed or the test accounts).
 *  Masked whoever wrote them: a person's initials (one to three letters alone), and any run of five or more digits
 *  (a phone, an account, an id; spaces, «+» and «-» between the digits) that the made-up data does not hold. */
export function shownAsIs(text, { known, data }) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!s) return true;
  if (/^\p{L}{1,3}$/u.test(s)) return false;
  const runs = s.match(/\+?\d(?:[\s+-]*\d){4,}/gu) ?? [];
  if (runs.some((r) => !data.includes(r) && !data.includes(r.replace(/[\s+-]/g, "")))) return false;
  if (data.includes(s)) return true;
  const tokens = s.match(/\p{L}{2,}/gu) ?? [];
  return tokens.every((x) => known.has(x.toLowerCase()));
}

/** In the page: every text (its words, its boxes), every field's value, and every picture or video a person uploaded
 *  (from another origin than the site's), with their boxes. The program decides what to mask (shownAsIs). */
export function textsOfPage({ origin }) {
  const box = (r) => ({ left: r.left, top: r.top, width: r.width, height: r.height });
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!(n.textContent ?? "").trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    texts.push({ text: n.textContent, boxes: [...range.getClientRects()].map(box) });
  }
  for (const el of document.querySelectorAll("input, textarea")) if (el.value) texts.push({ text: el.value, boxes: [box(el.getBoundingClientRect())] });
  const uploaded = [];
  for (const el of document.querySelectorAll("img, video, [style*='background-image']")) {
    const src = el.currentSrc || el.src || (getComputedStyle(el).backgroundImage.match(/url\("?([^")]+)/)?.[1] ?? "");
    if (src && !src.startsWith("data:") && new URL(src, location.href).origin !== origin) uploaded.push(box(el.getBoundingClientRect()));
  }
  return { texts, uploaded };
}

/** In the page: a grey box over each of these boxes. Returns how many were drawn. */
export function drawMasks(boxes) {
  let n = 0;
  for (const r of boxes) {
    if (r.width < 1 || r.height < 1) continue;
    const el = document.createElement("div");
    el.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background:#9aa8a1;border-radius:3px;z-index:2147483647;pointer-events:none`;
    document.documentElement.append(el);
    n += 1;
  }
  return n;
}

/** Masks a page: every text not shown as it is, and every uploaded picture. Returns how many boxes were drawn. */
export async function maskAllButMadeUp(page, madeUp, origin) {
  const known = new Set(madeUp.words);
  const { texts, uploaded } = await page.evaluate(textsOfPage, { origin });
  const boxes = [...texts.filter((x) => !shownAsIs(x.text, { known, data: madeUp.data })).flatMap((x) => x.boxes), ...uploaded];
  return page.evaluate(drawMasks, boxes);
}
export const shotName = (id, role, width, lang) => `${id}.${role}.${width}.${lang}.png`;

function freePort() {
  return new Promise((ok, no) => {
    const s = createServer();
    s.once("error", no);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

/** Every screen as each role that opens it, at 390×844 and 1280×900, in each language the product can be asked for,
 *  with a record beside each picture (Appendix G 11.4). From the built product on a port of its own with a store of
 *  its own; or, with `site`, from the product's hosted test site (brain/office.json «testSite»).
 *
 *  The product's reader <readers>/signin says how: its default export (context, base, role) signs a browser context in
 *  as a role; its optional `prepare(context, base)` readies a context first (a hosting's own sign-in, by cookie); its
 *  optional `secrets()` names the values it holds, so no error text carries one; `format` is "png" or "jpeg". A
 *  screen whose path has a parameter is taken only with a sample (the screens reader's `sample`). The language is the
 *  cookie the screens reader names («langCookie»); without one, only the product's first language is taken. */
export async function shots(root, { only = [], site = null } = {}) {
  const app = appDir(root);
  const { map, data } = await build(root);
  const facts = await reader(root, "screens");
  const langs = facts.langCookie ? data["site.json"].languages : data["site.json"].languages.slice(0, 1);
  const dir = join(root, office(root).readers);
  const file = ["mjs", "ts"].map((x) => join(dir, `signin.${x}`)).find((f) => existsSync(f));
  const how = file ? await import(pathToFileURL(file).href) : {};
  const signIn = how.default ?? (async () => {});
  const secrets = (await how.secrets?.()) ?? [];
  const type = how.format === "jpeg" ? "jpeg" : "png";
  // what a picture may show: the product's own words (its word files) and its made-up data (its seed, its test
  // accounts), as the reader names them; every other text, and every picture a person uploaded, is masked
  const madeUp = madeUpOf(root, how.madeUp);
  const ext = type === "jpeg" ? "jpg" : "png";
  // an error's words, with every value the reader holds and every address taken out
  const clean = (e) => secrets.reduce((s, v) => (v ? s.split(v).join("<value>") : s), String(e?.message ?? e)).replace(/https?:\/\/\S+/g, "<address>");
  // the product's own Playwright: its app's, else its root's («playwright» or «@playwright/test»)
  const { chromium } = (() => {
    for (const from of [join(app, "package.json"), join(root, "package.json")])
      for (const name of ["playwright", "@playwright/test"]) {
        try {
          return createRequire(from)(name);
        } catch {
          // the next place
        }
      }
    throw new Error("no Playwright in the product («playwright» or «@playwright/test»)");
  })();
  let server = null;
  let base = site;
  if (!site) {
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [join(app, "node_modules", "next", "dist", "bin", "next"), "start", "--port", String(port), "--hostname", "127.0.0.1"], {
      cwd: app,
      env: { ...process.env, INBOX_FILE: join(mkdtempSync(join(tmpdir(), "brain-shots-")), "inbox.json"), SESSION_SECRET: randomBytes(32).toString("hex") },
      stdio: ["ignore", "pipe", "pipe"],
    });
  }
  const out = join(root, "brain", "shots");
  mkdirSync(out, { recursive: true });
  const made = [];
  const missed = [];
  let browser;
  try {
    if (server)
      await new Promise((ok, no) => {
        let said = "";
        server.stdout.on("data", (d) => {
          said += d;
          if (/Ready in/.test(said)) ok();
        });
        server.on("exit", (code) => no(new Error(`the product ended (${code})`)));
      });
    browser = await chromium.launch();
    // what the site serves, for each picture's record
    let served = null;
    for (const s of map.screens.filter((x) => !x.dev && (!only.length || only.includes(x.id)))) {
      if (/\[/.test(s.path) && !s.sample) {
        missed.push(`${s.id}: its path has a parameter and the screens reader gives no sample`);
        continue;
      }
      const path = s.path.replace(/\[(?:\.\.\.)?([^\]]+)\]/g, (_, k) => encodeURIComponent(s.sample?.[k] ?? k));
      for (const role of s.roles.filter((r) => r !== "no-role")) {
        for (const width of [390, 1280]) {
          for (const lang of langs) {
            const context = await browser.newContext({ viewport: SIZES[width], deviceScaleFactor: 1 });
            const name = `${s.id}.${role}.${width}.${lang}.${ext}`;
            try {
              await how.prepare?.(context, base);
              if (facts.langCookie) await context.addCookies([{ name: facts.langCookie, value: lang, url: base }]);
              await signIn(context, base, role);
              if (served === null) {
                const v = await context.request.get(`${base}/brain/version.json`).catch(() => null);
                served = v?.ok() ? ((await v.json().catch(() => ({}))).sha ?? "") : "";
              }
              const page = await context.newPage();
              await page.goto(`${base}${path}`, { waitUntil: "networkidle", timeout: 60_000 });
              // a dialog or a toast left open is not the screen
              await page.keyboard.press("Escape").catch(() => {});
              const masked = await maskAllButMadeUp(page, madeUp, new URL(base).origin);
              await page.screenshot({ path: join(out, name), type, ...(type === "jpeg" ? { quality: 72 } : {}) });
              writeFileSync(
                join(out, `${name}.json`),
                `${JSON.stringify({ screen: s.id, role, width, height: SIZES[width].height, lang, path: s.path, at: page.url().replace(base, "").split("?")[0], site: site ? "test site" : "local build", served: served || null, taken: new Date().toISOString(), known: "seen", madeUp: madeUp.said, masked }, null, 2)}\n`,
              );
              made.push(name);
            } catch (e) {
              missed.push(`${name}: ${clean(e)}`);
            } finally {
              await context.close();
            }
          }
        }
      }
    }
  } finally {
    await browser?.close();
    server?.kill();
  }
  return { made, missed };
}

// ── the command ──────────────────────────────────────────────────────────────────────────────────────────────────────

export async function main(argv, { cwd = process.cwd(), say = console.log } = {}) {
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" }).trim();
  const [command, ...rest] = argv;
  if (command === "generate") {
    const r = await generate(root, rest.includes("--data") ? { data: true } : {});
    say(`brain generate ${VERSION}: ${r.screens} screens, ${r.arrows} arrows in brain/map.json; ${r.files ? `${r.files} files in ${slashed(relative(root, r.out))}` : "no pages' data (BRAIN_ROUTE is not 1)"}`);
    return 0;
  }
  if (command === "check") {
    const strict = rest.includes("--strict");
    const { warned, failed } = await review(root, { strict });
    const fails = strict ? [...failed, ...warned] : failed;
    if (fails.length) say(`office/brain: failed ${fails[0]}${fails.length > 1 ? ` (and ${fails.length - 1} more)` : ""}`);
    else if (warned.length) say(`office/brain: passed, with ${warned.length} warning${warned.length > 1 ? "s" : ""}: ${warned[0]}`);
    else say("office/brain: passed");
    for (const l of [...fails.slice(1), ...(fails.length ? [] : warned.slice(1))]) say(`  ${l}`);
    return fails.length ? 1 : 0;
  }
  if (command === "data") {
    const r = await generate(root, { data: true, map: false });
    say(`brain data ${VERSION}: ${r.files} files in ${slashed(relative(root, r.out))}; brain/map.json untouched`);
    return 0;
  }
  if (command === "shots") {
    const onSite = rest.includes("--site");
    const r = await shots(root, { only: rest.filter((x) => !x.startsWith("--")), site: onSite ? office(root).testSite || null : null });
    say(`brain shots: ${r.made.length} pictures in brain/shots/, from ${onSite ? "the test site" : "a local build"}${r.missed.length ? `; ${r.missed.length} not taken:` : ""}`);
    for (const m of r.missed) say(`  ${m}`);
    return r.missed.length ? 1 : 0;
  }
  say("brain generate [--data] · brain data · brain check [--strict] · brain shots [--site] [<screen id>…]");
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => (process.exitCode = code),
    (error) => {
      console.error(`brain: it could not run: ${error.message}`);
      process.exitCode = 2;
    },
  );
}
