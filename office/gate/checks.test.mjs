// The gate's runner: the base's own copy of a check, the refusals before a post, and the statuses it posts.
// Its scratch repositories are made under a hostile git setting (autocrlf on), as on the owner's Windows PC.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { baseRunner, CHECKS, fromBase, main, parse, post, sketchOnly, statusesFor, verdictFor, whyNotPost, wordOf } from "./checks.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function scratchRepo() {
  const repo = mkdtempSync(join(tmpdir(), "office-gate-"));
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=office", "-c", "user.email=office@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=true", ...args], { cwd: repo, encoding: "utf8" });
  const put = (path, text) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  git("init", "-q", "-b", "test");
  git("config", "core.autocrlf", "true");
  return { repo, git, put };
}

function baseAndPr() {
  const s = scratchRepo();
  s.put("product/tests/helpers.ts", "helper v1\n");
  s.put("product/tests/rule-1.test.ts", "rule one\n");
  s.put("product/tests/rule-2.test.ts", "rule two\n");
  s.put("product/eslint.config.mjs", "lint v1\n");
  s.git("add", ".");
  s.git("commit", "-q", "-m", "base");
  s.git("update-ref", "refs/remotes/origin/test", "HEAD");
  return s;
}

test("from the base: nothing is copied on the base itself, though the files on disk have other line ends", () => {
  const s = baseAndPr();
  const dest = join(s.repo, "product", "tests-base");
  const r = fromBase(s.repo, "origin/test", "product/tests", dest);
  assert.deepEqual(r.copied, []);
  assert.ok(!existsSync(dest));
  assert.equal(fromBase(s.repo, "origin/test", "product/eslint.config.mjs", join(s.repo, "product", "eslint-base.config.mjs")).copied.length, 0);
});

test("from the base: a test weakened and a test cut both run as the base has them, with its helpers, in LF", () => {
  const s = baseAndPr();
  s.git("switch", "-q", "-c", "pr");
  s.put("product/tests/rule-2.test.ts", "rule two WEAKER\n");
  s.git("rm", "-q", "product/tests/rule-1.test.ts");
  s.put("product/tests/rule-3.test.ts", "rule three\n");
  s.git("add", ".");
  s.git("commit", "-q", "-m", "pr");
  const dest = join(s.repo, "product", "tests-base");
  const r = fromBase(s.repo, "origin/test", "product/tests", dest);
  assert.deepEqual(r.copied.sort(), ["product/tests/rule-1.test.ts", "product/tests/rule-2.test.ts"]);
  assert.deepEqual(readdirSync(dest).sort(), ["helpers.ts", "rule-1.test.ts", "rule-2.test.ts"]);
  assert.equal(readFileSync(join(dest, "rule-2.test.ts"), "utf8"), "rule two\n");
});

test("from the base: only the tests that differ run twice; a same test is left out", () => {
  const s = baseAndPr();
  s.git("switch", "-q", "-c", "pr");
  s.put("product/tests/rule-2.test.ts", "rule two WEAKER\n");
  s.git("commit", "-qam", "pr");
  const dest = join(s.repo, "product", "tests-base");
  fromBase(s.repo, "origin/test", "product/tests", dest);
  assert.deepEqual(readdirSync(dest).sort(), ["helpers.ts", "rule-2.test.ts"]);
});

test("from the base: a file the pull request changes is copied; one it leaves is not; a path the base lacks is not", () => {
  const s = baseAndPr();
  s.git("switch", "-q", "-c", "pr");
  s.put("product/eslint.config.mjs", "lint v2 weaker\n");
  s.git("commit", "-qam", "pr");
  const dest = join(s.repo, "product", "eslint-base.config.mjs");
  assert.deepEqual(fromBase(s.repo, "origin/test", "product/eslint.config.mjs", dest).copied, ["product/eslint.config.mjs"]);
  assert.equal(readFileSync(dest, "utf8"), "lint v1\n");
  const none = fromBase(s.repo, "origin/test", "product/e2e", join(s.repo, "product", "e2e-base"));
  assert.deepEqual(none.copied, []);
  assert.match(none.said, /has no product\/e2e yet/);
});

test("the runner: the base's own copy runs when the pull request changes it, and not when it does not", () => {
  const s = scratchRepo();
  s.put("office/gate/checks.mjs", "// the base's runner\n");
  s.git("add", ".");
  s.git("commit", "-q", "-m", "base");
  s.git("update-ref", "refs/remotes/origin/test", "HEAD");
  const scratch = mkdtempSync(join(tmpdir(), "office-gate-scratch-"));
  assert.equal(baseRunner(s.repo, "origin/test", scratch, join(s.repo, "office", "gate", "checks.mjs")), null);
  s.put("office/gate/checks.mjs", "// a weaker runner\n");
  s.git("commit", "-qam", "pr");
  const theirs = baseRunner(s.repo, "origin/test", scratch, join(s.repo, "office", "gate", "checks.mjs"));
  assert.equal(readFileSync(theirs, "utf8"), "// the base's runner\n");
});

test("posting: refused from a tree with changes, from checks that changed it, and on a head that is not the pull request's", () => {
  const sha = "a".repeat(40);
  assert.match(whyNotPost({ dirtyBefore: " M product/lib/rules.ts", dirtyAfter: "", sha, prHead: sha }), /had changes before/);
  assert.match(whyNotPost({ dirtyBefore: "", dirtyAfter: "?? product/new-file.ts", sha, prHead: sha }), /changed the tree/);
  assert.match(whyNotPost({ dirtyBefore: "", dirtyAfter: "", sha, prHead: "b".repeat(40) }), /pull request's head is bbbbbbb/);
  assert.equal(whyNotPost({ dirtyBefore: "", dirtyAfter: "", sha, prHead: sha }), null);
  assert.equal(whyNotPost({ dirtyBefore: "", dirtyAfter: "", sha, prHead: "" }), null);
});

test("posting: one status a check, named office/<check>: passed is success, failed is failure, blocked is error", () => {
  const results = CHECKS.map((name, n) => ({ name, ok: n !== 2, blocked: name === "text-scan", summary: `${name} said ${"x".repeat(200)}` }));
  const statuses = statusesFor(results, { platform: "win32", node: "v24.15.0" });
  assert.deepEqual(statuses.map((s) => s.context), ["office/lint", "office/types", "office/unit", "office/journeys", "office/brain", "office/secret-scan", "office/text-scan"]);
  assert.deepEqual(statuses.map((s) => s.state), ["success", "success", "failure", "success", "success", "success", "error"]);
  assert.deepEqual(results.map(wordOf), ["passed", "passed", "failed", "passed", "passed", "passed", "blocked"]);
  for (const s of statuses) assert.ok(s.description.length <= 140);
  const calls = [];
  post({ gh: (args) => calls.push(args), repo: "owner/repo", sha: "c".repeat(40), statuses });
  assert.equal(calls.length, 7);
  assert.deepEqual(calls[2].slice(0, 6), ["api", "-X", "POST", `repos/owner/repo/statuses/${"c".repeat(40)}`, "-f", "state=failure"]);
  assert.ok(calls[2].includes("context=office/unit"));
});

test("the verdict: yes, no, or a sketch alone (one order's folder, nothing else)", () => {
  assert.deepEqual(verdictFor("yes", { say: "read and run: good" }), { state: "success", description: "read and run: good" });
  assert.deepEqual(verdictFor("no"), { state: "failure", description: "no" });
  assert.deepEqual(verdictFor("sketch", { files: ["brain/orders/12/sketch.md", "brain/orders/12/sketch.json", "brain/orders/12/pictures/inbox.list.after.390.ar.png"] }), { state: "success", description: "sketch: no build" });
  assert.match(verdictFor("sketch", { files: ["brain/orders/12/sketch.md", "product/app/page.tsx"] }).description, /^sketch: it touches product\/app\/page\.tsx, outside brain\/orders\/<n>\/$/);
  assert.match(verdictFor("sketch", { files: ["brain/orders/12/sketch.md", "brain/orders/13/sketch.md"] }).description, /the sketches of #12 and #13/);
  assert.match(verdictFor("sketch", { files: ["brain/orders/README.md"] }).description, /outside brain\/orders\/<n>\//);
  assert.equal(verdictFor("sketch", { files: [] }).state, "failure");
  assert.deepEqual(sketchOnly(["brain/orders/7/v2/sketch.json"]), { ok: true, n: 7 });
});

test("the verdict: posted as office/verdict on the pull request's head, by a stand-in for gh", () => {
  const calls = [];
  const head = "e".repeat(40);
  const gh = (args) => {
    calls.push(args);
    if (args[0] === "pr") return JSON.stringify({ headRefOid: head, files: [{ path: "brain/orders/12/sketch.md" }] });
    if (args[0] === "repo") return JSON.stringify({ nameWithOwner: "owner/repo" });
    return "{}";
  };
  const log = console.log;
  console.log = () => {};
  let code;
  try {
    code = main(["--verdict", "sketch", "--pr", "12"], { gh });
  } finally {
    console.log = log;
  }
  assert.equal(code, 0);
  const posted = calls.filter((c) => c[0] === "api");
  assert.equal(posted.length, 1);
  assert.equal(posted[0][3], `repos/owner/repo/statuses/${head}`);
  assert.ok(posted[0].includes("context=office/verdict") && posted[0].includes("state=success") && posted[0].includes("description=sketch: no build"));
  assert.throws(() => parse(["--verdict", "maybe", "--pr", "1"]), /yes, no or sketch/);
  assert.throws(() => parse(["--verdict", "yes"]), /wants the pull request/);
});

test("the command: what it takes, and what it refuses", () => {
  assert.deepEqual(parse([]).checks, CHECKS);
  assert.equal(parse([]).named, false);
  assert.equal(parse(["unit"]).named, true);
  assert.equal(parse([]).base, process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : "origin/test");
  const o = parse(["unit", "lint", "--base", "origin/main", "--pr", "7", "--post", "--words", "a.txt", "b.md"]);
  assert.deepEqual([o.checks, o.base, o.pr, o.post, o.words], [["unit", "lint"], "origin/main", "7", true, ["a.txt", "b.md"]]);
  assert.throws(() => parse(["tests"]), /what is «tests»/);
  assert.throws(() => parse(["--pr", "seven"]), /number/);
});

test("the command: text-scan on a pull request's words, posted on its head, by a stand-in for gh", () => {
  const s = scratchRepo();
  s.put("office/scan/scan.mjs", readFileSync(join(ROOT, "office", "scan", "scan.mjs"), "utf8"));
  s.put("office/gate/checks.mjs", readFileSync(join(ROOT, "office", "gate", "checks.mjs"), "utf8"));
  s.git("add", ".");
  s.git("commit", "-q", "-m", "base");
  s.git("update-ref", "refs/remotes/origin/test", "HEAD");
  const sha = s.git("rev-parse", "HEAD").trim();
  const calls = [];
  const gh = (args) => {
    calls.push(args);
    if (args[0] === "pr") return JSON.stringify({ title: "A clean title", body: "Clean words.", headRefOid: sha });
    if (args[0] === "repo") return JSON.stringify({ nameWithOwner: "owner/repo" });
    return "{}";
  };
  const log = console.log;
  const said = [];
  console.log = (...a) => said.push(a.join(" "));
  let code;
  try {
    code = main(["text-scan", "--pr", "7", "--post", "--as-is"], { gh, cwd: s.repo });
  } finally {
    console.log = log;
  }
  assert.equal(code, 0, said.join("\n"));
  const posted = calls.filter((c) => c[0] === "api");
  assert.equal(posted.length, 1);
  assert.equal(posted[0][3], `repos/owner/repo/statuses/${sha}`);
  assert.ok(posted[0].includes("context=office/text-scan") && posted[0].includes("state=success"));

  calls.length = 0;
  const other = (args) => (args[0] === "pr" ? JSON.stringify({ title: "t", body: "b", headRefOid: "d".repeat(40) }) : gh(args));
  console.log = (...a) => said.push(a.join(" "));
  try {
    code = main(["text-scan", "--pr", "7", "--post", "--as-is"], { gh: (a) => (calls.push(a), other(a)), cwd: s.repo });
  } finally {
    console.log = log;
  }
  assert.equal(code, 3, "a head that is not the pull request's is never posted on");
  assert.equal(calls.filter((c) => c[0] === "api").length, 0);
});

test("the app's folder: brain/office.json's «app», by default «product», never a path out of the repository", async () => {
  const { appFolder } = await import("./checks.mjs");
  const s = scratchRepo();
  assert.equal(appFolder(s.repo), "product", "no office.json");
  for (const [app, want] of [[".", "."], ["web", "web"], ["apps/site", "apps/site"], ["../elsewhere", "product"], ["", "product"], [7, "product"]]) {
    s.put("brain/office.json", JSON.stringify({ app }));
    assert.equal(appFolder(s.repo), want, JSON.stringify(app));
  }
  s.put("brain/office.json", "not json");
  assert.equal(appFolder(s.repo), "product");
});

test("the command: a check that cannot run is «blocked», printed so and never taken for passed", () => {
  const s = scratchRepo();
  s.put("product/package.json", JSON.stringify({ scripts: { lint: "eslint ." } }));
  s.put("office/gate/checks.mjs", readFileSync(join(ROOT, "office", "gate", "checks.mjs"), "utf8"));
  s.git("add", ".");
  s.git("commit", "-q", "-m", "an app with no brain script");
  s.git("update-ref", "refs/remotes/origin/test", "HEAD");
  const said = [];
  const log = console.log;
  console.log = (...a) => said.push(a.join(" "));
  let code;
  try {
    code = main(["brain", "--as-is"], { cwd: s.repo });
  } finally {
    console.log = log;
  }
  assert.equal(code, 1, "a blocked check is no pass");
  assert.ok(said.some((l) => /^office\/brain: blocked the app has no npm script «brain» \(\d+ s\)$/.test(l)), said.join("\n"));
});
