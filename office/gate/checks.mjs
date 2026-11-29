#!/usr/bin/env node
// The gate's six checks as one command: lint · types · unit · journeys · secret-scan · text-scan. GitHub's machines may
// run them (.github/workflows/), and so may the checking role on its own machine, which then posts each result on the
// commit as a status under the same name. One file, no package: the base branch's own copy can run against a pull
// request, and does, when the pull request changes this file.
//
//   node office/gate/checks.mjs [check …] [--base origin/test] [--pr <n>] [--words <file> …] [--post]
//   (or, from the app's folder: npm run checks -- [the same])
//
// The app is the folder brain/office.json names («app», by default «product»); it has the npm scripts lint,
// typecheck, test, build and e2e, its unit tests in tests/ and its journeys in e2e/.
//
//   check …       some of the six (default: all six)
//   --base        the base branch, as git names it (default: origin/$GITHUB_BASE_REF, else origin/test)
//   --pr <n>      the pull request: text-scan reads its title and text, and --post checks that HEAD is its head
//   --words       files of words for text-scan, instead of --pr (the workflow passes the event's title and text)
//   --post        post each result on HEAD as a commit status (gh api …/statuses/<sha>), one context per check
//   --as-is       run this copy even when the base's copy differs (set by the copy that hands over to the base's)
//
// Where the base already holds a check (its lint rules, its unit tests, its journeys, its scanner), the base's own copy
// runs too, so a pull request cannot weaken a check and pass by it at once. Exit: 0 when every check run passed.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, posix, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const CHECKS = ["lint", "types", "unit", "journeys", "secret-scan", "text-scan"];
const HERE = "office/gate/checks.mjs";
const SCANNER = "office/scan/scan.mjs";

// ── git ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function gitIn(root) {
  return (args, { raw = false } = {}) =>
    execFileSync("git", ["-c", "core.quotePath=false", ...args], { cwd: root, encoding: raw ? "buffer" : "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
}

function objectId(git, rev) {
  try {
    return git(["rev-parse", "-q", "--verify", rev]).trim();
  } catch {
    return "";
  }
}

/** Where the product's app is in the repository: brain/office.json's «app» («.» for the root), by default «product».
 *  A path that would leave the repository is not taken. */
export function appFolder(root) {
  try {
    const app = JSON.parse(readFileSync(join(root, "brain", "office.json"), "utf8")).app;
    if (typeof app === "string" && app.trim() && !isAbsolute(app) && !app.split(/[\\/]/).includes("..")) return app.trim();
  } catch {
    // no office.json, or not JSON: the default
  }
  return "product";
}

/** A path of the app, as git names it from the root. */
const inApp = (ctx, path) => posix.normalize(posix.join(ctx.app, path));

const isTest = (name) => /\.(test|spec)\.[^/]+$/.test(name);

/**
 * The base's own copy of a check, put at `dest` beside the pull request's. Nothing is copied when the base has no `path`
 * yet, or when its copy is HEAD's. For a folder, the base's whole folder is copied (its helpers come with it) when one
 * of its tests differs from HEAD's or is gone from it, and then each test that is HEAD's own is left out. «Differs» is
 * asked of git's object ids, never of files on disk. Returns { copied: [paths in the repository], said }.
 */
export function fromBase(root, base, path, dest) {
  const git = gitIn(root);
  const there = objectId(git, `${base}:${path}`);
  if (!there) return { copied: [], said: `The base (${base}) has no ${path} yet, so only this copy runs.` };
  const kind = git(["cat-file", "-t", there]).trim();
  if (kind === "blob") {
    if (there === objectId(git, `HEAD:${path}`)) return { copied: [], said: `The base's ${path} is this one.` };
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, git(["show", `${base}:${path}`], { raw: true }));
    return { copied: [path], said: `This pull request changes ${path}, so the base's own copy runs too.` };
  }
  const files = git(["ls-tree", "-r", "--name-only", base, "--", path]).split("\n").filter(Boolean);
  const differs = files.filter((f) => isTest(f) && objectId(git, `${base}:${f}`) !== objectId(git, `HEAD:${f}`));
  if (!differs.length) return { copied: [], said: `The base's tests in ${path} are these.` };
  rmSync(dest, { recursive: true, force: true });
  for (const f of files) {
    if (isTest(f) && !differs.includes(f)) continue;
    const to = join(dest, relative(path, f));
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, git(["show", `${base}:${f}`], { raw: true }));
  }
  return { copied: differs, said: `${differs.length} of the base's tests in ${path} differ from this pull request's, or are gone from it: they run too (${differs.join(", ")}).` };
}

// ── running ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function run(command, args, cwd) {
  // on Windows npm and npx are .cmd files, which only a shell runs: hand it one line (the words here are this file's own)
  const shell = process.platform === "win32" && (command === "npm" || command === "npx");
  const options = { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FORCE_COLOR: "0" } };
  const line = [command, ...args.map((a) => (/[\s"*]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))].join(" ");
  const r = shell ? spawnSync(line, { ...options, shell: true }) : spawnSync(command, args, options);
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  process.stdout.write(out.endsWith("\n") || !out ? out : `${out}\n`);
  return { ok: r.status === 0, out };
}

const counted = (out, re) => [...out.matchAll(re)].reduce((n, m) => n + Number(m[1]), 0);

/** The six checks, each { ok, summary }; `ctx`: { root, product, base, words }. */
export const STEPS = {
  lint(ctx) {
    const own = run("npm", ["run", "lint"], ctx.product);
    const dest = join(ctx.product, "eslint-base.config.mjs");
    const b = fromBase(ctx.root, ctx.base, inApp(ctx, "eslint.config.mjs"), dest);
    console.log(b.said);
    try {
      if (!b.copied.length) return { ok: own.ok, summary: own.ok ? "no problem, no warning" : "problems found" };
      const theirs = run("npx", ["eslint", ".", "--max-warnings", "0", "-c", "eslint-base.config.mjs"], ctx.product);
      return { ok: own.ok && theirs.ok, summary: `${own.ok ? "clean" : "problems"} by its rules, ${theirs.ok ? "clean" : "problems"} by the base's` };
    } finally {
      rmSync(dest, { force: true });
    }
  },
  types(ctx) {
    const r = run("npm", ["run", "typecheck"], ctx.product);
    return { ok: r.ok, summary: r.ok ? "no type error" : "type errors" };
  },
  unit(ctx) {
    const own = run("npm", ["test"], ctx.product);
    const dest = join(ctx.product, "tests-base");
    const b = fromBase(ctx.root, ctx.base, inApp(ctx, "tests"), dest);
    console.log(b.said);
    let theirs = { ok: true, out: "" };
    try {
      if (b.copied.length) theirs = run("node", ["--test", "tests-base/**/*.test.ts"], ctx.product);
    } finally {
      rmSync(dest, { recursive: true, force: true });
    }
    const office = run("node", ["--test", "office/**/*.test.mjs"], ctx.root);
    const all = own.out + theirs.out + office.out;
    const pass = counted(all, /^ℹ pass (\d+)/gm);
    const fail = counted(all, /^ℹ fail (\d+)/gm);
    const ok = own.ok && theirs.ok && office.ok;
    return { ok, summary: `${pass} passed, ${fail} failed${b.copied.length ? ` (with ${b.copied.length} of the base's)` : ""}` };
  },
  journeys(ctx) {
    const build = run("npm", ["run", "build"], ctx.product);
    if (!build.ok) return { ok: false, summary: "the build failed" };
    const dest = join(ctx.product, "e2e-base");
    const b = fromBase(ctx.root, ctx.base, inApp(ctx, "e2e"), dest);
    console.log(b.said);
    try {
      const r = run("npm", ["run", "e2e"], ctx.product);
      const passed = counted(r.out, /^\s*(\d+) passed/gm);
      const failed = counted(r.out, /^\s*(\d+) failed/gm);
      return { ok: r.ok, summary: `${passed} passed, ${failed} failed${b.copied.length ? ` (with ${b.copied.length} of the base's)` : ""}` };
    } finally {
      rmSync(dest, { recursive: true, force: true });
    }
  },
  "secret-scan"(ctx) {
    const scanner = scannerFor(ctx);
    const r = run("node", [scanner.file, "--diff", ctx.base], ctx.root);
    return { ok: r.ok, summary: `${lastLine(r.out)}${scanner.base ? "" : " (this copy of the scanner: the base has none)"}` };
  },
  "text-scan"(ctx) {
    if (!ctx.words.length) return { ok: true, skipped: true, summary: "no words to scan: give --pr <n> or --words" };
    const scanner = scannerFor(ctx);
    const r = run("node", [scanner.file, "--text", ...ctx.words], ctx.root);
    return { ok: r.ok, summary: lastLine(r.out) };
  },
};

const lastLine = (out) => out.trim().split("\n").filter((l) => l.startsWith("office scan:")).pop() ?? "it did not say";

function scannerFor(ctx) {
  const git = gitIn(ctx.root);
  if (objectId(git, `${ctx.base}:${SCANNER}`)) {
    const file = join(ctx.scratch, "scan-base.mjs");
    writeFileSync(file, git(["show", `${ctx.base}:${SCANNER}`], { raw: true }));
    console.log("The base's own scanner runs.");
    return { file, base: true };
  }
  console.log(`The base (${ctx.base}) has no scanner yet, so this copy runs.`);
  return { file: join(ctx.root, ...SCANNER.split("/")), base: false };
}

// ── posting ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Why these results may not be posted on `sha`, or null. `pr`: the pull request's head, when one was named. */
export function whyNotPost({ dirtyBefore, dirtyAfter, sha, prHead }) {
  if (dirtyBefore) return `the tree had changes before the checks ran:\n${dirtyBefore}`;
  if (dirtyAfter) return `the checks changed the tree:\n${dirtyAfter}`;
  if (prHead && prHead !== sha) return `HEAD is ${sha.slice(0, 7)}, but the pull request's head is ${prHead.slice(0, 7)}`;
  return null;
}

/** The statuses to post: one for each check that ran, under its own name. */
export function statusesFor(results, { platform = process.platform, node = process.version } = {}) {
  return results
    .filter((r) => !r.skipped)
    .map((r) => ({
      context: r.name,
      state: r.ok ? "success" : "failure",
      description: `${r.summary} · run by the checking role (${platform}, node ${node})`.slice(0, 140),
    }));
}

export function post({ gh, repo, sha, statuses }) {
  for (const s of statuses) {
    gh(["api", "-X", "POST", `repos/${repo}/statuses/${sha}`, "-f", `state=${s.state}`, "-f", `context=${s.context}`, "-f", `description=${s.description}`]);
  }
}

const ghReal = (args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

// ── the command ──────────────────────────────────────────────────────────────────────────────────────────────────────

export function parse(argv) {
  const o = { checks: [], base: "", pr: "", words: [], post: false, asIs: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base") o.base = argv[++i] ?? "";
    else if (a === "--pr") o.pr = argv[++i] ?? "";
    else if (a === "--post") o.post = true;
    else if (a === "--as-is") o.asIs = true;
    else if (a === "--words") while (argv[i + 1] && !argv[i + 1].startsWith("--")) o.words.push(argv[++i]);
    else if (CHECKS.includes(a)) o.checks.push(a);
    else throw new Error(`what is «${a}»? The checks are ${CHECKS.join(", ")}`);
  }
  if (!o.checks.length) o.checks = [...CHECKS];
  o.base ||= process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : "origin/test";
  if (o.pr && !/^\d+$/.test(o.pr)) throw new Error("--pr wants the pull request's number");
  return o;
}

/** When the base holds a different copy of this file, its path in a scratch folder (to run instead), else null. */
export function baseRunner(root, base, scratch, self) {
  const git = gitIn(root);
  const there = objectId(git, `${base}:${HERE}`);
  if (!there) return null;
  const mine = git(["hash-object", `--path=${HERE}`, self]).trim();
  if (mine === there) return null;
  const file = join(scratch, "checks-base.mjs");
  writeFileSync(file, git(["show", `${base}:${HERE}`], { raw: true }));
  return file;
}

/** The command. `gh` runs GitHub's program (a stand-in in the tests); `cwd`: where the repository is. */
export function main(argv, { gh = ghReal, cwd = process.cwd() } = {}) {
  const o = parse(argv);
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" }).trim();
  const scratch = mkdtempSync(join(tmpdir(), "office-checks-"));
  try {
    const self = fileURLToPath(import.meta.url);
    if (!o.asIs) {
      const theirs = baseRunner(root, o.base, scratch, self);
      if (theirs) {
        console.log(`This pull request changes ${HERE}: the base's own copy runs the checks.`);
        const r = spawnSync(process.execPath, [theirs, ...argv, "--as-is"], { cwd: root, stdio: "inherit" });
        return r.status ?? 1;
      }
    }
    const git = gitIn(root);
    const sha = git(["rev-parse", "HEAD"]).trim();
    const dirty = () => git(["status", "--porcelain"]).trim();
    const dirtyBefore = dirty();
    let prHead = "";
    const words = [...o.words];
    if (o.pr) {
      const pr = JSON.parse(gh(["pr", "view", o.pr, "--json", "title,body,headRefOid"]));
      prHead = pr.headRefOid;
      if (!words.length && o.checks.includes("text-scan")) {
        writeFileSync(join(scratch, "title.txt"), `${pr.title}\n`);
        writeFileSync(join(scratch, "text.md"), `${pr.body ?? ""}\n`);
        words.push(join(scratch, "title.txt"), join(scratch, "text.md"));
      }
    }
    const app = appFolder(root);
    const ctx = { root, app, product: join(root, app), base: o.base, words, scratch };
    console.log(`The checks at ${sha.slice(0, 7)}, against ${o.base}: ${o.checks.join(" · ")}`);
    const results = [];
    for (const name of o.checks) {
      console.log(`\n━━━ ${name} ━━━`);
      const started = Date.now();
      let r;
      try {
        r = STEPS[name](ctx);
      } catch (error) {
        r = { ok: false, summary: `it could not run: ${error.message}` };
      }
      results.push({ name, ...r, seconds: Math.round((Date.now() - started) / 1000) });
    }
    const dirtyAfter = dirty();
    console.log(`\n━━━ the checks at ${sha.slice(0, 7)} ━━━`);
    for (const r of results) console.log(`${r.skipped ? "skipped" : r.ok ? "pass   " : "FAIL   "} ${r.name.padEnd(12)} ${String(r.seconds).padStart(4)} s  ${r.summary}`);
    const allOk = results.every((r) => r.ok);
    if (o.post) {
      const why = whyNotPost({ dirtyBefore, dirtyAfter: dirtyAfter !== dirtyBefore ? dirtyAfter : "", sha, prHead });
      if (why) {
        console.log(`\nNothing is posted: ${why}`);
        return 3;
      }
      const repo = JSON.parse(gh(["repo", "view", "--json", "nameWithOwner"])).nameWithOwner;
      const statuses = statusesFor(results);
      post({ gh, repo, sha, statuses });
      console.log(`\nPosted on ${repo}@${sha.slice(0, 7)}: ${statuses.map((s) => `${s.context}=${s.state}`).join(" · ")}`);
    }
    return allOk ? 0 : 1;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`office checks: it could not run — ${error.message}`);
    process.exitCode = 2;
  }
}
