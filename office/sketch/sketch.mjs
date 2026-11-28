#!/usr/bin/env node
// The sketch recipe: photographs an order's sketch, as the product's own front end draws it with made-up data, at
// phone and desktop width, in English and Arabic, beside what is there today; saves the pictures in
// brain/orders/<issue>/pictures/; and prints the issue's comment (the Brain link and the pictures). A sketch that is a
// note (a change of words or of a rule) has no pictures: its comment is the before and after.
//
//   node office/sketch/sketch.mjs <issue> [--comment <file>] [--build]
//
// It starts the built product on a free port of its own (BRAIN_ROUTE=on, a store of its own, GitHub not asked) and
// ends it, however it ends. `--build` builds first; without it, a product never built is built.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";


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

/** The two sizes of every picture: 390×844 (a phone) and 1280×900 (a desktop). */
export const SIZES = { 390: { width: 390, height: 844 }, 1280: { width: 1280, height: 900 } };
export const LANGS = ["en", "ar"];

/** The pictures of a sketch of screens, by name: <screenId>.<state>.<before|after>.<390|1280>.<lang>.png («before» is
 *  what the screen draws today; «after» is the sketch). */
export function pictureNames(sketch) {
  if (sketch.kind !== "screens") return [];
  const out = [];
  (sketch.screens ?? []).forEach((_, i) => {
    const s = sketch.screens[i];
    for (const which of ["today", "sketch"]) {
      const when = which === "today" ? "before" : "after";
      for (const width of Object.keys(SIZES)) for (const lang of LANGS) out.push({ file: `${s.screen}.${s.state}.${when}.${width}.${lang}.png`, screen: i, which, width, lang });
    }
  });
  return out;
}

const said = (t, lang) => (typeof t === "string" ? t : t && typeof t === "object" && lang in t ? t[lang] : t && t.word ? `«${t.word}»` : "");

/** The issue's comment for a sketch: its Brain link, and its pictures (or its before and after). */
export function commentFor(sketch, { repo, testBranch, testSite }) {
  const n = sketch.issue;
  const link = testSite ? `${testSite.replace(/\/$/, "")}/brain/orders/${n}` : `https://github.com/${repo}/tree/${testBranch}/brain/orders/${n}`;
  const raw = (file) => `https://raw.githubusercontent.com/${repo}/${testBranch}/brain/orders/${n}/pictures/${file}`;
  const lines = [`**The sketch of #${n}, version ${sketch.version}:** ${sketch.title.en} · ${sketch.title.ar}`, "", `The Brain link: ${link}`, ""];
  if (sketch.kind === "note") {
    lines.push("| Before | After |", "|---|---|", `| ${said(sketch.note.before, "en")} | ${said(sketch.note.after, "en")} |`, `| ${said(sketch.note.before, "ar")} | ${said(sketch.note.after, "ar")} |`);
  } else {
    sketch.screens.forEach((screen, i) => {
      lines.push(`**${screen.screen}**: ${said(screen.say, "en")}`, "");
      for (const lang of LANGS) {
        lines.push(`| ${lang === "en" ? "English" : "العربية"} | Today | The sketch |`, "|---|---|---|");
        for (const width of Object.keys(SIZES)) lines.push(`| ${width} | ![before](${raw(`${screen.screen}.${screen.state}.before.${width}.${lang}.png`)}) | ![after](${raw(`${screen.screen}.${screen.state}.after.${width}.${lang}.png`)}) |`);
        lines.push("");
      }
    });
  }
  lines.push("Accept it with the label `accepted`, or say in a comment what is wrong: a new version follows.");
  return `${lines.join("\n").trim()}\n`;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

function startProduct(product, port) {
  const server = spawn(process.execPath, [join(product, "node_modules", "next", "dist", "bin", "next"), "start", "--port", String(port), "--hostname", "127.0.0.1"], {
    cwd: product,
    env: { ...process.env, BRAIN_ROUTE: "on", BRAIN_OFFLINE: "1", INBOX_FILE: join(mkdtempSync(join(tmpdir(), "office-sketch-")), "inbox.json"), SESSION_SECRET: randomBytes(32).toString("hex") },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const ready = new Promise((resolve, reject) => {
    let out = "";
    server.stdout.on("data", (d) => {
      out += d;
      if (/Ready in/.test(out)) resolve();
    });
    server.stderr.on("data", (d) => (out += d));
    server.on("exit", (code) => reject(new Error(`the product ended (${code}): ${out.slice(-400)}`)));
  });
  return { server, ready };
}

export async function main(argv, { cwd = process.cwd() } = {}) {
  const n = Number(argv.find((a) => /^\d+$/.test(a)));
  if (!n) throw new Error("which order? node office/sketch/sketch.mjs <issue>");
  const at = argv.indexOf("--comment");
  const commentFile = at >= 0 ? argv[at + 1] : "";
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8" }).trim();
  const product = join(root, appFolder(root));
  const folder = join(root, "brain", "orders", String(n));
  const sketch = JSON.parse(readFileSync(join(folder, "sketch.json"), "utf8"));
  const office = JSON.parse(readFileSync(join(root, "brain", "office.json"), "utf8"));
  const names = pictureNames(sketch);
  if (names.length) {
    if (argv.includes("--build") || !existsSync(join(product, ".next", "BUILD_ID"))) {
      const shell = process.platform === "win32";
      const built = spawnSync(shell ? "npm run build" : "npm", shell ? [] : ["run", "build"], { cwd: product, stdio: "inherit", shell });
      if (built.status !== 0) throw new Error("the build failed");
    }
    const { chromium } = createRequire(join(product, "package.json"))("playwright");
    const port = await freePort();
    const { server, ready } = startProduct(product, port);
    let browser;
    try {
      await ready;
      browser = await chromium.launch();
      rmSync(join(folder, "pictures"), { recursive: true, force: true });
      mkdirSync(join(folder, "pictures"), { recursive: true });
      for (const p of names) {
        const context = await browser.newContext({ viewport: SIZES[p.width], deviceScaleFactor: 1 });
        await context.addCookies([{ name: "inbox_lang", value: p.lang, url: `http://127.0.0.1:${port}` }]);
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        const r = await page.goto(`http://127.0.0.1:${port}/brain/sketch/${n}?screen=${p.screen}&which=${p.which}`);
        if (r?.status() !== 200) throw new Error(`${p.file}: the product answered ${r?.status()}`);
        await page.getByTestId(`sketch-${p.which}`).waitFor();
        if (errors.length) throw new Error(`${p.file}: ${errors.join(" | ")}`);
        await page.screenshot({ path: join(folder, "pictures", p.file), fullPage: true });
        await context.close();
        console.log(`brain/orders/${n}/pictures/${p.file}`);
      }
    } finally {
      await browser?.close();
      server.kill();
    }
  }
  const comment = commentFor(sketch, office);
  if (commentFile) writeFileSync(commentFile, comment);
  console.log(`\n${comment}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => (process.exitCode = code),
    (error) => {
      console.error(`office sketch: it could not run — ${error.message}`);
      process.exitCode = 2;
    },
  );
}
