// The Brain's pages. Each page is one reader: it reads its file or folder under brain/ and, where the product has the
// real thing, a small reader of it (the app's routes, the schema, the components, the rule functions, GitHub's issues),
// and gives a page model; one renderer (BrainView) draws every page model. A further page is one more entry here.
import { join, posix } from "node:path";
import Link from "next/link";
import type { ReactNode } from "react";
import { DesignSheet } from "../../components/DesignSheet.tsx";
import { TABLES } from "../schema.ts";
import { mayDecide, maySend, mayRead } from "../rules.ts";
import type { Person, Role } from "../people.ts";
import { PEOPLE } from "../people.ts";
import { fill, type Lang, type WordKey, type Words } from "../words.ts";
import { dbDrift, readDbNotes } from "./db.ts";
import { doableNow, needsHuman, readTasks, STAGES, type Stage, type Task } from "./issues.ts";
import { mapDrift, readMap, realRoutes, screenKeys, type ProductMap } from "./map.ts";
import { Markdown, MarkdownLine } from "./markdown.tsx";
import { listOrders, pictureOf, readOrder, type Order } from "./orders.ts";
import { brainDir, filesIn, officeSettings, readText, repoDir, repoPath, walk } from "./place.ts";
import { say } from "./sketch.tsx";

export type Cell = string | { text: string; href?: string; code?: boolean; chip?: string; dir?: "auto" | "ltr" } | { md: string };
export type Block =
  | { kind: "lead"; text: string }
  | { kind: "note"; text: string; tone?: "danger" | "ok"; items?: string[] }
  | { kind: "markdown"; source: string; file?: string }
  | { kind: "table"; head: string[]; rows: Cell[][] }
  | { kind: "cards"; cards: { title: string; href?: string; facts: [string, Cell[]][] }[] }
  | { kind: "links"; items: { text: string; href: string }[] }
  | { kind: "filters"; path: string; query: Record<string, string>; groups: { param: string; label: string; options: { value: string; label: string }[] }[]; all: string }
  | { kind: "search"; path: string; q: string; label: string }
  | { kind: "section"; title: string; blocks: Block[] }
  | { kind: "live"; node: ReactNode };
export type BrainPage = { title: string; source: string; blocks: Block[] };
export type Ctx = { slug: string[]; query: Record<string, string>; lang: Lang; w: Words };
type Reader = (ctx: Ctx) => Promise<BrainPage | null> | BrainPage | null;

const stageWord = (w: Words, s: Stage | null) => (s ? w[`stage_${s}` as WordKey] : w.stage_none);
const yes = (w: Words, b: boolean) => (b ? w.brainYes : w.brainNo);

/** A markdown file's links, as addresses: another markdown file of the repository opens in /brain/md; any other file
 *  of the repository opens on GitHub; a web address stays as it is. */
function linksFrom(file: string) {
  const { repo, testBranch } = officeSettings();
  return (target: string): string | null => {
    if (/^https?:\/\//.test(target) || target.startsWith("#")) return target;
    if (target.startsWith("/")) return target;
    const path = posix.normalize(posix.join(posix.dirname(file), target.split("#")[0]));
    if (path.startsWith("..")) return null;
    if (path.endsWith(".md")) return `/brain/md?file=${encodeURIComponent(path)}`;
    return repo ? `https://github.com/${repo}/blob/${testBranch}/${path}` : null;
  };
}

function markdownBlocks(full: string): Block[] {
  const source = readText(full);
  return source === null ? [] : [{ kind: "markdown", source, file: repoPath(full) }];
}

/** A folder of markdown files, as one section each: its first heading is the section's title. Newest first by name. */
function folderOfNotes(dir: string, newestFirst = false): Block[] {
  const files = filesIn(dir, /\.md$/);
  if (newestFirst) files.reverse();
  return files.map((full) => {
    const source = readText(full) ?? "";
    const title = /^#\s+(.*)$/m.exec(source)?.[1] ?? repoPath(full);
    return { kind: "section", title, blocks: [{ kind: "markdown", source: source.replace(/^#\s+.*$/m, "").trim(), file: repoPath(full) }] };
  });
}

function taskTable(tasks: Task[], w: Words, orders: Order[]): Block {
  return {
    kind: "table",
    head: [w.brainColTask, w.brainColStage, w.brainColPrio, w.brainColDeadline, w.brainColAssignee, w.brainColBlocked, w.brainColSketch],
    rows: tasks.map((t) => [
      { text: `#${t.number} ${t.title}`, href: t.url, dir: "auto" },
      { text: t.stageLabels.length > 1 ? t.stageLabels.join(" + ") : stageWord(w, t.stage), chip: t.stage ?? "none" },
      `prio:${t.prio}`,
      t.deadline ?? "—",
      t.assignees.join(", ") || "—",
      t.blockedBy ? String(t.blockedBy) : "—",
      orders.some((o) => o.n === t.number) ? { text: `/brain/orders/${t.number}`, href: `/brain/orders/${t.number}` } : "—",
    ]),
  };
}


// ── the pages ────────────────────────────────────────────────────────────────────────────────────────────────────────

const front: Reader = async ({ w }) => {
  const map = readMap();
  const orders = listOrders(screenKeys(map));
  const read = await readTasks();
  const tasks = read.tasks ?? [];
  const blocks: Block[] = [{ kind: "lead", text: w.brainFrontLead }];
  if (read.tasks === null) blocks.push({ kind: "note", text: fill(w.brainIssuesNotAsked, { why: read.why }) });
  const waiting = needsHuman(tasks);
  blocks.push({ kind: "section", title: w.brainWaiting, blocks: [waiting.length ? taskTable(waiting, w, orders) : { kind: "note", text: w.brainNothing }] });
  const byStage: Block[] = [];
  for (const stage of [...STAGES, null] as (Stage | null)[]) {
    const here = tasks.filter((t) => t.stage === stage && (t.open || stage === "on-test"));
    const folders = stage === null && read.tasks === null ? orders.filter((o) => !tasks.some((t) => t.number === o.n)) : [];
    if (!here.length && !folders.length) continue;
    byStage.push({ kind: "section", title: `${stageWord(w, stage)} (${here.length + folders.length})`, blocks: [here.length ? taskTable(here, w, orders) : { kind: "links", items: folders.map((o) => ({ text: `#${o.n}`, href: `/brain/orders/${o.n}` })) }] });
  }
  blocks.push({ kind: "section", title: w.brainByStage, blocks: byStage.length ? byStage : [{ kind: "note", text: w.brainNothing }] });
  blocks.push({ kind: "section", title: w.brainPages, blocks: [{ kind: "links", items: PAGES.slice(1).map((p) => ({ text: w[p.word], href: `/brain/${p.slug}` })) }] });
  return { title: w.brain, source: read.tasks ? `${read.source} · brain/orders/` : "brain/orders/", blocks };
};

const mapPage: Reader = async ({ w, lang, query }) => {
  const map = readMap();
  const orders = listOrders(screenKeys(map));
  const read = await readTasks();
  const stageOf = (n: number): Stage | "none" => read.tasks?.find((t) => t.number === n)?.stage ?? "none";
  const ordersOf = (screen: string) => orders.filter((o) => o.sketch?.screens?.some((s) => s.screen === screen));
  const drift = mapDrift(map);
  const pick = { role: query.role ?? "", flow: query.flow ?? "", stage: query.stage ?? "", module: query.module ?? "", device: query.device ?? "" };
  const shown = map.screens.filter(
    (s) =>
      (!pick.role || s.roles.includes(pick.role)) &&
      (!pick.flow || s.flows.includes(pick.flow)) &&
      (!pick.module || s.module === pick.module) &&
      (!pick.device || s.devices.includes(pick.device)) &&
      (!pick.stage || ordersOf(s.id).some((o) => stageOf(o.n) === pick.stage)),
  );
  const flowName = (id: string) => map.flows.find((f) => f.id === id)?.names[lang] ?? id;
  const moduleName = (id: string) => map.product.modules.find((m) => m.id === id)?.names[lang] ?? id;
  return {
    title: w.brainPage_map,
    source: "brain/map.json · product/app/**/page.tsx · product/app/api/**/route.ts",
    blocks: [
      { kind: "lead", text: w.brainMapLead },
      drift.length
        ? { kind: "note", tone: "danger", text: w.brainMapDrift, items: drift }
        : { kind: "note", tone: "ok", text: fill(w.brainMapAgree, { screens: map.screens.length, routes: map.routes.length }) },
      {
        kind: "filters",
        path: "/brain/map",
        query: pick,
        all: w.brainFilterAll,
        groups: [
          { param: "role", label: w.brainFilterRole, options: map.product.roles.map((r) => ({ value: r, label: w[`role_${r}` as WordKey] ?? r })) },
          { param: "flow", label: w.brainFilterFlow, options: map.flows.map((f) => ({ value: f.id, label: f.names[lang] })) },
          { param: "stage", label: w.brainFilterStage, options: [...STAGES, "none" as const].map((s) => ({ value: s, label: stageWord(w, s === "none" ? null : s) })) },
          { param: "module", label: w.brainFilterModule, options: map.product.modules.map((m) => ({ value: m.id, label: m.names[lang] })) },
          { param: "device", label: w.brainFilterDevice, options: ["phone", "desktop"].map((d) => ({ value: d, label: w[`device_${d}` as WordKey] })) },
        ],
      },
      { kind: "note", text: fill(w.brainShown, { n: shown.length, all: map.screens.length }) },
      {
        kind: "cards",
        cards: shown.map((s) => ({
          title: s.names[lang],
          href: s.route.includes("[") ? undefined : s.route,
          facts: [
            [w.brainColRoute, [{ text: s.route, code: true, dir: "ltr" }]],
            [w.brainColWho, s.roles.map((r) => w[`role_${r}` as WordKey] ?? r)],
            [w.brainColFlows, s.flows.map((f) => ({ text: flowName(f), href: `/brain/map?flow=${f}` }))],
            [w.brainColModule, [moduleName(s.module)]],
            [w.brainColDevices, s.devices.map((d) => w[`device_${d}` as WordKey] ?? d)],
            [w.brainColReads, s.reads.length ? s.reads.map((c) => ({ text: c, code: true, dir: "ltr" })) : ["—"]],
            [w.brainColWrites, s.writes.length ? s.writes.map((c) => ({ text: c, code: true, dir: "ltr" })) : ["—"]],
            [w.brainColStates, s.states.map((st) => ({ text: st[lang], dir: "auto" as const }))],
            [w.brainColOrders, ordersOf(s.id).length ? ordersOf(s.id).map((o) => ({ text: `#${o.n}`, href: `/brain/orders/${o.n}` })) : ["—"]],
          ],
        })),
      },
      {
        kind: "section",
        title: w.brainFlows,
        blocks: [
          {
            kind: "table",
            head: [w.brainFilterFlow, w.brainColScreen, w.brainColJourney],
            rows: map.flows.map((f) => [{ text: f.names[lang], href: `/brain/map?flow=${f.id}` }, f.screens.map((id) => map.screens.find((s) => s.id === id)?.names[lang] ?? id).join(" → "), { text: f.journey, dir: "ltr" }]),
          },
        ],
      },
    ],
  };
};

const designsystem: Reader = ({ w }) => ({
  title: w.brainPage_designsystem,
  source: "product/lib/tokens.ts · product/components/ui.tsx · brain/design.md",
  blocks: [{ kind: "lead", text: w.brainDesignLead }, { kind: "live", node: <DesignSheet w={w} /> }, ...markdownBlocks(join(brainDir(), "design.md"))],
});

const db: Reader = ({ w }) => {
  const notes = readDbNotes();
  const drift = dbDrift(TABLES, notes);
  const columns = TABLES.reduce((n, t) => n + t.columns.length, 0);
  return {
    title: w.brainPage_db,
    source: "product/lib/schema.ts · brain/db.md",
    blocks: [
      { kind: "lead", text: w.brainDbLead },
      drift.length ? { kind: "note", tone: "danger", text: w.brainDbDrift, items: drift } : { kind: "note", tone: "ok", text: fill(w.brainDbAgree, { tables: TABLES.length, columns }) },
      ...(notes.intro ? [{ kind: "markdown", source: notes.intro } as Block] : []),
      ...TABLES.map((t): Block => {
        const n = notes.tables.find((x) => x.name === t.name);
        return {
          kind: "section",
          title: t.name,
          blocks: [
            ...(n?.about ? [{ kind: "markdown", source: n.about } as Block] : []),
            {
              kind: "table",
              head: [w.brainColColumn, w.brainColType, w.brainColRequired, w.brainColNote],
              rows: t.columns.map((c) => [
                { text: c.name, code: true, dir: "ltr" },
                { text: c.values ? `${c.type}: ${c.values.join(" | ")}` : c.max ? `${c.type} ≤ ${c.max}` : c.type, code: true, dir: "ltr" },
                yes(w, c.required),
                n?.columns[c.name] ? { md: n.columns[c.name] } : "—",
              ]),
            },
          ],
        };
      }),
    ],
  };
};

const rules: Reader = ({ w }) => {
  const map = readMap();
  return {
    title: w.brainPage_rules,
    source: "brain/rules.md · brain/map.json · product/lib/rules.ts",
    blocks: [
      { kind: "lead", text: w.brainRulesLead },
      {
        kind: "table",
        head: ["#", w.brainColRule, w.brainColCode, w.brainColCheck],
        rows: map.rules.map((r) => [String(r.n), { text: r.says, dir: "ltr" }, { text: r.code, code: true, dir: "ltr" }, { text: r.test, code: true, dir: "ltr" }]),
      },
      ...markdownBlocks(join(brainDir(), "rules.md")),
    ],
  };
};

const decisions: Reader = ({ w }) => ({
  title: w.brainPage_decisions,
  source: "brain/decisions/",
  blocks: [{ kind: "lead", text: w.brainDecisionsLead }, ...folderOfNotes(join(brainDir(), "decisions"), true)],
});

const orders: Reader = async (ctx) => {
  const { w, lang, slug } = ctx;
  const map = readMap();
  if (slug[1]) return orderPage(ctx, map);
  const all = listOrders(screenKeys(map));
  const read = await readTasks();
  return {
    title: w.brainPage_orders,
    source: "brain/orders/",
    blocks: [
      { kind: "lead", text: w.brainOrdersLead },
      all.length
        ? {
            kind: "table",
            head: [w.brainColTask, w.brainColStage, w.brainColSketch],
            rows: all.map((o) => [
              { text: `#${o.n} ${o.sketch ? o.sketch.title[lang] : ""}`, href: `/brain/orders/${o.n}`, dir: "auto" },
              { text: stageWord(w, read.tasks?.find((t) => t.number === o.n)?.stage ?? null), chip: read.tasks?.find((t) => t.number === o.n)?.stage ?? "none" },
              o.sketch ? fill(w.brainVersion, { v: o.sketch.version }) : o.problems.join("; "),
            ]),
          }
        : { kind: "note", text: w.brainNothing },
    ],
  };
};

function orderPage({ w, lang, slug }: Ctx, map: ProductMap): BrainPage | null {
  if (!/^\d+$/.test(slug[1]) || slug.length > 2) return null;
  const order = readOrder(Number(slug[1]), screenKeys(map));
  if (!order) return null;
  const { repo } = officeSettings();
  const blocks: Block[] = [];
  if (order.problems.length) blocks.push({ kind: "note", tone: "danger", text: `brain/orders/${order.n}/sketch.json`, items: order.problems });
  if (repo) blocks.push({ kind: "links", items: [{ text: fill(w.brainOrderIssue, { n: order.n }), href: `https://github.com/${repo}/issues/${order.n}` }] });
  if (order.sketch) blocks.push({ kind: "note", text: fill(w.brainVersion, { v: order.sketch.version }) });
  if (order.words) blocks.push({ kind: "markdown", source: order.words.replace(/^#\s+.*$/m, "").trim(), file: `brain/orders/${order.n}/sketch.md` });
  const s = order.sketch;
  if (s?.kind === "note" && s.note) {
    blocks.push({ kind: "table", head: [w.brainBefore, w.brainAfter], rows: [[{ text: say(s.note.before, lang, w), dir: "auto" }, { text: say(s.note.after, lang, w), dir: "auto" }]] });
  }
  (s?.screens ?? []).forEach((screen, i) => {
    const name = map.screens.find((x) => x.id === screen.screen)?.names[lang] ?? screen.screen;
    // today before the sketch, the phone before the desktop
    const rank = (p: string) => {
      const x = pictureOf(p);
      return x ? (x.when === "before" ? 0 : 2) + (x.width === 390 ? 0 : 1) : 9;
    };
    const pictures = order.pictures
      .filter((p) => {
        const x = pictureOf(p);
        return x !== null && x.screen === screen.screen && x.state === screen.state && x.lang === lang;
      })
      .sort((a, b) => rank(a) - rank(b));
    blocks.push({
      kind: "section",
      title: name,
      blocks: [
        ...(screen.say ? [{ kind: "lead", text: say(screen.say, lang, w) } as Block] : []),
        { kind: "live", node: <Pictures n={order.n} files={pictures} w={w} /> },
        { kind: "live", node: <Frames n={order.n} screen={i} w={w} /> },
      ],
    });
  });
  return { title: `#${order.n} ${s ? s.title[lang] : ""}`, source: `brain/orders/${order.n}/`, blocks };
}

function Pictures({ n, files, w }: { n: number; files: string[]; w: Words }) {
  if (!files.length) return null;
  const label = (f: string) => {
    const x = pictureOf(f);
    return x ? `${x.when === "before" ? w.brainToday : w.brainSketch} · ${x.width === 390 ? w.device_phone : w.device_desktop}` : f;
  };
  return (
    <div className="pictures">
      {files.map((f) => (
        <figure key={f}>
          <figcaption className="small muted">{label(f)}</figcaption>
          {/* a picture the sketch recipe made, served from brain/orders/ as it is */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/brain/files/orders/${n}/pictures/${f}`} alt={label(f)} loading="lazy" />
        </figure>
      ))}
    </div>
  );
}

function Frames({ n, screen, w }: { n: number; screen: number; w: Words }) {
  return (
    <div className="stack">
      <p className="small muted">{w.brainLiveFrames}</p>
      <div className="frames">
        {(["today", "sketch"] as const).map((which) => (
          <figure key={which}>
            <figcaption className="small">
              {which === "today" ? w.brainToday : w.brainSketch} ·{" "}
              <a href={`/brain/sketch/${n}?screen=${screen}&which=${which}`} target="_blank" rel="noreferrer">
                {w.brainOpen}
              </a>
            </figcaption>
            <iframe src={`/brain/sketch/${n}?screen=${screen}&which=${which}`} title={`${which} ${n} ${screen}`} className="frame-phone" loading="lazy" />
          </figure>
        ))}
      </div>
    </div>
  );
}

const issues: Reader = async ({ w, query }) => {
  const map = readMap();
  const orders = listOrders(screenKeys(map));
  const read = await readTasks();
  const show = ["now", "human", "all"].includes(query.show ?? "") ? (query.show as string) : "all";
  const blocks: Block[] = [{ kind: "lead", text: w.brainIssuesLead }];
  blocks.push({ kind: "filters", path: "/brain/issues", query: { show: show === "all" ? "" : show }, all: w.brainShowAll, groups: [{ param: "show", label: w.brainPage_issues, options: [{ value: "now", label: w.brainShowNow }, { value: "human", label: w.brainShowHuman }] }] });
  if (read.tasks === null) blocks.push({ kind: "note", text: fill(w.brainIssuesNotAsked, { why: read.why }) });
  else {
    const tasks = show === "now" ? doableNow(read.tasks) : show === "human" ? needsHuman(read.tasks) : read.tasks;
    blocks.push({ kind: "note", text: fill(w.brainIssuesFrom, { source: read.source }) });
    blocks.push(tasks.length ? taskTable(tasks, w, orders) : { kind: "note", text: w.brainNothing });
  }
  return { title: w.brainPage_issues, source: read.tasks ? read.source : "GitHub", blocks };
};

const api: Reader = ({ w }) => {
  const map = readMap();
  const real = realRoutes();
  const drift = mapDrift(map).filter((d) => /route/.test(d));
  return {
    title: w.brainPage_api,
    source: "product/app/api/**/route.ts · brain/map.json",
    blocks: [
      { kind: "lead", text: w.brainApiLead },
      drift.length ? { kind: "note", tone: "danger", text: w.brainMapDrift, items: drift } : { kind: "note", tone: "ok", text: fill(w.brainMapAgree, { screens: map.screens.length, routes: real.length }) },
      {
        kind: "cards",
        cards: real.map((r) => {
          const m = map.routes.find((x) => x.call === r.call);
          return {
            title: r.call,
            facts: [
              [w.brainColCode, [{ text: r.file, code: true, dir: "ltr" }]],
              [w.brainColWho, (m?.who ?? []).map((x) => (x === "everyone" ? w.brainFilterAll : (w[`role_${x}` as WordKey] ?? x)))],
              [w.brainColRules, m?.rules.length ? m.rules.map((n) => ({ text: `#${n}`, href: "/brain/rules" })) : ["—"]],
              [w.brainColAnswers, Object.entries(m?.answers ?? {}).map(([code, what]) => ({ text: `${code} ${what}`, dir: "ltr" }))],
            ],
          };
        }),
      },
    ],
  };
};

const roles: Reader = ({ w, lang }) => {
  const map = readMap();
  const person = (role: string): Person | null => (role === "visitor" ? null : { id: `as-${role}`, role: role as Role, name: { en: role, ar: role } });
  return {
    title: w.brainPage_roles,
    source: "product/lib/rules.ts · product/lib/people.ts",
    blocks: [
      { kind: "lead", text: w.brainRolesLead },
      {
        kind: "table",
        head: [w.brainColRole, w.brainMaySend, w.brainMayRead, w.brainMayDecide, w.brainColWho],
        rows: map.product.roles.map((r) => {
          const p = person(r);
          return [w[`role_${r}` as WordKey] ?? r, yes(w, maySend(p)), yes(w, mayRead(p)), yes(w, mayDecide(p)), PEOPLE.filter((x) => x.role === r).map((x) => x.name[lang]).join(", ") || "—"];
        }),
      },
    ],
  };
};

const AGENT_PLACES = ["AGENTS.md", "CLAUDE.md", "brain/AGENTS.md", ".claude", ".codex", ".agents", ".hermes", ".cursor"];

const skills: Reader = ({ w }) => {
  const present = AGENT_PLACES.filter((p) => readText(join(/* turbopackIgnore: true */ repoDir(), p)) !== null || walk(join(/* turbopackIgnore: true */ repoDir(), p), /./).length > 0);
  return {
    title: w.brainPage_skills,
    source: "brain/skills/ · the agent files of the repository",
    blocks: [
      { kind: "lead", text: w.brainSkillsLead },
      { kind: "section", title: w.brainAgentFiles, blocks: [{ kind: "links", items: present.map((p) => ({ text: p, href: p.endsWith(".md") ? `/brain/md?file=${encodeURIComponent(p)}` : `/brain/md` })) }] },
      ...folderOfNotes(join(brainDir(), "skills")),
    ],
  };
};

const md: Reader = ({ w, query }) => {
  const files = walk(repoDir(), /\.md$/).map(repoPath);
  const file = query.file ?? "";
  if (file) {
    if (!files.includes(file)) return null;
    return { title: file, source: file, blocks: [{ kind: "links", items: [{ text: w.brainPage_md, href: "/brain/md" }] }, ...markdownBlocks(join(repoDir(), ...file.split("/")))] };
  }
  const q = (query.q ?? "").trim();
  const blocks: Block[] = [{ kind: "lead", text: w.brainMdLead }, { kind: "search", path: "/brain/md", q, label: w.brainSearch }];
  if (q) {
    const hits: Cell[][] = [];
    for (const f of files) {
      (readText(join(repoDir(), ...f.split("/"))) ?? "").split(/\r?\n/).forEach((line, n) => {
        if (hits.length < 200 && line.toLowerCase().includes(q.toLowerCase())) hits.push([{ text: `${f}:${n + 1}`, href: `/brain/md?file=${encodeURIComponent(f)}`, dir: "ltr" }, { text: line.trim().slice(0, 200), dir: "auto" }]);
      });
    }
    blocks.push({ kind: "note", text: fill(w.brainSearchFor, { q, n: hits.length }) }, { kind: "table", head: ["", ""], rows: hits });
  } else blocks.push({ kind: "links", items: files.map((f) => ({ text: f, href: `/brain/md?file=${encodeURIComponent(f)}` })) });
  return { title: w.brainPage_md, source: "the repository's *.md", blocks };
};

const memory: Reader = ({ w }) => ({
  title: w.brainPage_memory,
  source: "brain/memory/",
  blocks: [{ kind: "lead", text: w.brainMemoryLead }, ...folderOfNotes(join(brainDir(), "memory"))],
});

export const PAGES: { slug: string; word: WordKey; read: Reader }[] = [
  { slug: "", word: "brainPage_front", read: front },
  { slug: "map", word: "brainPage_map", read: mapPage },
  { slug: "designsystem", word: "brainPage_designsystem", read: designsystem },
  { slug: "db", word: "brainPage_db", read: db },
  { slug: "rules", word: "brainPage_rules", read: rules },
  { slug: "decisions", word: "brainPage_decisions", read: decisions },
  { slug: "orders", word: "brainPage_orders", read: orders },
  { slug: "issues", word: "brainPage_issues", read: issues },
  { slug: "api", word: "brainPage_api", read: api },
  { slug: "roles", word: "brainPage_roles", read: roles },
  { slug: "skills", word: "brainPage_skills", read: skills },
  { slug: "md", word: "brainPage_md", read: md },
  { slug: "memory", word: "brainPage_memory", read: memory },
];

/** The page at /brain/<slug…>, or null for none. */
export async function readPage(ctx: Ctx): Promise<BrainPage | null> {
  const page = PAGES.find((p) => p.slug === (ctx.slug[0] ?? ""));
  if (!page || (ctx.slug.length > 1 && page.slug !== "orders")) return null;
  return page.read(ctx);
}

// ── the one renderer ─────────────────────────────────────────────────────────────────────────────────────────────────

function CellView({ cell }: { cell: Cell }) {
  if (typeof cell === "string") return <span dir="auto">{cell}</span>;
  if ("md" in cell) return <MarkdownLine text={cell.md} />;
  const inner = cell.code ? <code>{cell.text}</code> : cell.text;
  const body = cell.chip ? <span className={`chip chip-${cell.chip}`}>{inner}</span> : inner;
  if (!cell.href) return <span dir={cell.dir}>{body}</span>;
  return cell.href.startsWith("/") ? (
    <Link href={cell.href} dir={cell.dir}>
      {body}
    </Link>
  ) : (
    <a href={cell.href} dir={cell.dir} rel="noreferrer">
      {body}
    </a>
  );
}

const hrefWith = (path: string, query: Record<string, string>, param: string, value: string) => {
  const q = new URLSearchParams(Object.entries({ ...query, [param]: value }).filter(([, v]) => v));
  const s = q.toString();
  return s ? `${path}?${s}` : path;
};

export function BlockView({ block }: { block: Block }): ReactNode {
  switch (block.kind) {
    case "lead":
      return <p className="muted">{block.text}</p>;
    case "note":
      return (
        <div className={`note${block.tone === "danger" ? " note-danger" : block.tone === "ok" ? " note-ok" : ""}`} data-testid={block.tone ? `brain-${block.tone}` : undefined}>
          <p style={{ margin: 0 }}>{block.text}</p>
          {block.items?.length ? (
            <ul className="md-list">
              {block.items.map((x, i) => (
                <li key={i} dir="ltr">
                  {x}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      );
    case "markdown":
      return <Markdown source={block.source} linkTo={block.file ? linksFrom(block.file) : undefined} />;
    case "table":
      return (
        <div className="table-wrap">
          <table className="brain-table">
            <thead>
              <tr>
                {block.head.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>
                      <CellView cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "cards":
      return (
        <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {block.cards.map((card, i) => (
            <li key={i} className="card" data-testid="brain-card">
              <h3 style={{ marginBlockEnd: "var(--space-3)" }}>{card.href ? <Link href={card.href}>{card.title}</Link> : card.title}</h3>
              <dl className="facts">
                {card.facts.map(([label, cells], j) => (
                  <div key={j} style={{ display: "contents" }}>
                    <dt>{label}</dt>
                    <dd>
                      {cells.map((cell, k) => (
                        <span key={k}>
                          {k ? " · " : null}
                          <CellView cell={cell} />
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      );
    case "links":
      return block.items.length ? (
        <ul className="link-list">
          {block.items.map((item) => (
            <li key={item.href + item.text}>
              {item.href.startsWith("/") ? <Link href={item.href}>{item.text}</Link> : <a href={item.href} rel="noreferrer">{item.text}</a>}
            </li>
          ))}
        </ul>
      ) : null;
    case "filters":
      return (
        <div className="filters" data-testid="brain-filters">
          {block.groups.map((g) => (
            <div key={g.param} className="filter-group">
              <span className="small muted">{g.label}</span>
              <Link className={!block.query[g.param] ? "chip chip-on" : "chip"} href={hrefWith(block.path, block.query, g.param, "")} aria-current={!block.query[g.param] ? "true" : undefined}>
                {block.all}
              </Link>
              {g.options.map((o) => (
                <Link key={o.value} className={block.query[g.param] === o.value ? "chip chip-on" : "chip"} href={hrefWith(block.path, block.query, g.param, o.value)} aria-current={block.query[g.param] === o.value ? "true" : undefined}>
                  {o.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      );
    case "search":
      return (
        <form action={block.path} method="get" className="row">
          <input name="q" defaultValue={block.q} className="control" aria-label={block.label} style={{ maxInlineSize: "24rem" }} />
          <button type="submit" className="button button-secondary">
            {block.label}
          </button>
        </form>
      );
    case "section":
      return (
        <section className="stack">
          <h2>{block.title}</h2>
          {block.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </section>
      );
    case "live":
      return <>{block.node}</>;
  }
}

export function BrainView({ page, w }: { page: BrainPage; w: Words }) {
  return (
    <div className="stack">
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <div>
          <h1 dir="auto">{page.title}</h1>
          <p className="small" data-testid="brain-source">
            {fill(w.brainDrawnFrom, { source: page.source })}
          </p>
        </div>
      </header>
      {page.blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
}

