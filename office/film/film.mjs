#!/usr/bin/env node
// The film: every journey of the product, run in a real browser against its built version and filmed, one video for
// each, with an index that names the commit, each journey, its result and its video. After a merge into the test
// branch it is made from the test branch's head: by GitHub's machines when they run (.github/workflows/film.yml keeps
// it as the run's artifact), or by the office's machine, which keeps it in film/<commit>/.
//
//   node office/film/film.mjs [--out <folder>] [--build]
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** The journeys of a Playwright JSON report: each title, its result and its video, as paths from `base`. */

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

export function journeysOf(report, base) {
  const out = [];
  const visit = (suite, file) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const result = t.results?.at(-1);
        const video = result?.attachments?.find((a) => a.name === "video")?.path;
        out.push({ file: spec.file ?? file, title: spec.title, status: result?.status ?? "not run", video: video ? relative(base, video).split(sep).join("/") : null });
      }
    }
    for (const child of suite.suites ?? []) visit(child, child.file ?? file);
  };
  for (const s of report.suites ?? []) visit(s, s.file);
  return out;
}

export function indexFor({ sha, when, journeys }) {
  const lines = [`# The film of ${sha.slice(0, 7)}`, "", `Made ${when}, from the built product at ${sha}. One video for each journey.`, "", "| Journey | Result | Video |", "|---|---|---|"];
  for (const j of journeys) lines.push(`| ${j.title} (${j.file}) | ${j.status} | ${j.video ?? "— (it opens no page: it asks by HTTP alone)"} |`);
  const failed = journeys.filter((j) => j.status !== "passed").length;
  lines.push("", failed ? `${failed} of ${journeys.length} journeys did not pass.` : `All ${journeys.length} journeys passed.`);
  return `${lines.join("\n")}\n`;
}

export function main(argv, { cwd = process.cwd() } = {}) {
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" }).trim();
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const at = argv.indexOf("--out");
  const out = join(at >= 0 ? argv[at + 1] : join(root, "film"), sha.slice(0, 12));
  const product = join(root, appFolder(root));
  const shell = process.platform === "win32";
  const npm = (args) => spawnSync(shell ? ["npm", ...args].join(" ") : "npm", shell ? [] : args, { cwd: product, shell, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FILM_DIR: join(out, "journeys") } });
  if (argv.includes("--build") || !existsSync(join(product, ".next", "BUILD_ID"))) {
    const built = npm(["run", "build"]);
    if (built.status !== 0) throw new Error(`the build failed\n${built.stdout}${built.stderr}`);
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const run = npm(["run", "e2e", "--", "--reporter=json"]);
  const json = run.stdout.slice(run.stdout.indexOf("{"));
  const report = JSON.parse(json);
  const journeys = journeysOf(report, out);
  writeFileSync(join(out, "report.json"), json);
  const index = indexFor({ sha, when: new Date().toISOString(), journeys });
  writeFileSync(join(out, "index.md"), index);
  console.log(index);
  console.log(`The film: ${out}`);
  return journeys.length && journeys.every((j) => j.status === "passed") ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`office film: it could not run — ${error.message}`);
    process.exitCode = 2;
  }
}

