// The office's scan for secrets: what it finds, what it leaves, and that it never prints a value.
//
// Every key in this file is made from pieces at run time, so that no line here has a key's look itself: the gate runs
// this very scan over the lines a pull request adds, this file's among them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findingsIn, isKeyFile, kindOfFile, main, scanPatch, scanText } from "./scan.mjs";

const j = (...parts) => parts.join("");
const keys = {
  github: j("gh", "p_", "a1B2".repeat(9)),
  githubFine: j("github", "_pat_", "x".repeat(30)),
  stripe: j("sk", "_live_", "Zx9".repeat(8)),
  aws: j("AK", "IA", "ABCDEFGHIJKLMNOP"),
  slack: j("xo", "xb-", "1234567890-abcdef"),
  npm: j("np", "m_", "a1".repeat(18)),
  gitlab: j("gl", "pat-", "b2".repeat(12)),
  openai: j("sk", "-proj-", "q7W".repeat(10)),
  google: j("AI", "za", "Sy".repeat(18)),
  huggingface: j("hf", "_", "c3".repeat(12)),
  groq: j("gs", "k_", "d4".repeat(12)),
  xai: j("xa", "i-", "e5".repeat(12)),
};
const jwt = j("ey", "JhbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiIxIn0", ".", "c2lnbmF0dXJlX2hlcmU");
const privateKey = j("-----BEGIN ", "RSA ", "PRIVATE", " KEY-----");
const kinds = (line, opts) => findingsIn(line, opts).map((f) => f.kind);

test("scan: a key by its own look is found in code, in words and in settings", () => {
  for (const [name, key] of Object.entries(keys)) {
    for (const kind of ["code", "words", "settings"]) {
      assert.deepEqual(kinds(`const k = "${key}";`, { kind }), ["a key by its look"], `${name} in ${kind}`);
    }
  }
});

test("scan: a private key, a JWT, a password in an address and a bearer token are found", () => {
  assert.deepEqual(kinds(privateKey), ["a private key"]);
  assert.deepEqual(kinds(`token: "${jwt}"`, { kind: "words" }), ["a token's shape (JWT)"]);
  assert.deepEqual(kinds(j("see https://", "someone:", "pa55word", "@db.example.test/x")), ["a password in an address"]);
  assert.deepEqual(kinds(j("Authorization: Bear", "er ", "abcdefghijklmnopqrstuvwxyz0123")), ["a bearer token"]);
});

test("scan: a password in an address that only names a variable is left", () => {
  assert.deepEqual(kinds(j("git push https://x-access-token:", "${TOKEN}", "@github.com/o/r")), []);
  assert.deepEqual(kinds(j("https://x-access-token:", "$TOKEN", "@github.com/o/r")), []);
});

test("scan: a signed query is found; a comparison never is", () => {
  assert.deepEqual(kinds(j("https://site.test/a?to", "ken=abc123def456")), ["a signed address or query"]);
  assert.deepEqual(kinds(j("https://site.test/a?x=1&sig", "nature=abc123def456"), { kind: "words" }), ["a signed address or query"]);
  for (const kind of ["code", "words"]) assert.deepEqual(kinds(j("a&&e.ke", "y===t"), { kind }), [], `a comparison in ${kind}`);
});

test("scan: in code a member being set is no query, unless it stands in an address; in words it is cut", () => {
  const member = j("x;ae.cache", "Signal=function(){}");
  assert.deepEqual(kinds(member, { kind: "code" }), []);
  assert.deepEqual(kinds(member, { kind: "words" }), ["a signed address or query"]);
  assert.deepEqual(kinds(j('"https://id.test/cb?openid.si', 'g=abc123def"'), { kind: "code" }), ["a signed address or query"]);
});

test("scan: «NAME=value» at a line's start is a setting when its name says secret, or in a settings file", () => {
  assert.deepEqual(kinds(j("API_TO", "KEN=abc123def"), { kind: "code" }), ["a setting's value"]);
  assert.deepEqual(kinds(j("export SESSION_SEC", "RET=0123456789abcdef"), { kind: "words" }), ["a setting's value"]);
  assert.deepEqual(kinds(j("PO", "RT=3000"), { kind: "settings" }), ["a setting's value"]);
  assert.deepEqual(kinds(j("MAX_RETR", "IES = 5"), { kind: "code" }), [], "a plain constant in code");
  assert.deepEqual(kinds(j("NODE_E", "NV=production"), { kind: "words" }), [], "a name that says no secret, in words");
});

test("scan: a setting that only points at a secret kept elsewhere, or says it is none, is left", () => {
  for (const value of ["$API_TOKEN", "${API_TOKEN}", 'os.environ["API_TOKEN"]', "process.env.API_TOKEN", '""', "<your token>", "changeme"]) {
    assert.deepEqual(kinds(j("API_TO", "KEN=", value), { kind: "settings" }), [], value);
  }
});

test("scan: a secret's value written in for a name that says secret", () => {
  assert.deepEqual(kinds(j('const pass', 'word = "', "hunter2".repeat(3), '";'), { kind: "code" }), ["a secret's value written in"]);
  assert.deepEqual(kinds(j("  client_sec", "ret: ", "q1".repeat(10)), { kind: "settings" }), ["a secret's value written in"]);
  assert.deepEqual(kinds(j("//registry.npmjs.org/:_auth", "Token=", "z9".repeat(10)), { kind: "settings" }), ["a secret's value written in"]);
});

test("scan: code that only names a secret, a reference or a placeholder is left", () => {
  for (const line of [
    "const token = readTokenFromTheStore(request);",
    "  SESSION_SECRET: ${{ secrets.SESSION_SECRET }}",
    'const password = "your-password-here-please";',
    "const secret = process.env.SESSION_SECRET;",
    'apiKey: "SOME_CONSTANT_NAME_ONLY"',
    "token = await signIn(person)",
  ]) {
    assert.deepEqual(kinds(line, { kind: "code" }), [], line);
  }
  for (const line of ["  SESSION_SECRET: ${{ secrets.SESSION_SECRET }}", "  token: ${{ github.token }}", "password: <your password here>", "api_key: aWordWithNoDigitInIt", "secret: process.env.SESSION_SECRET"]) {
    assert.deepEqual(kinds(line, { kind: "settings" }), [], line);
  }
});

test("scan: a known value is found by its name, and a short one is not looked for", () => {
  const values = [
    { name: "OFFICE_KEY", value: "a-value-the-office-holds" },
    { name: "SHORT", value: "abc" },
  ];
  assert.deepEqual(kinds("it says a-value-the-office-holds here", { values }), ["the value of OFFICE_KEY"]);
  assert.deepEqual(kinds("abc abc abc", { values }), []);
});

test("scan: a file whose name says it holds keys", () => {
  for (const name of [".env", "product/.env.local", "certs/server.pem", "keys/app.p12", "id_rsa", "home/.ssh/id_ed25519"]) assert.ok(isKeyFile(name), name);
  for (const name of [".env.example", ".env.sample", "id_ed25519.pub", "keys.json", "product/app/api/key/route.ts", "envelope.ts"]) assert.ok(!isKeyFile(name), name);
});

test("scan: what a file holds, by its name", () => {
  assert.equal(kindOfFile(".github/workflows/checks.yml"), "settings");
  assert.equal(kindOfFile(".npmrc"), "settings");
  assert.equal(kindOfFile("brain/rules.md"), "words");
  assert.equal(kindOfFile("product/lib/rules.ts"), "code");
});

test("scan: a diff's added lines, by the file and the line in the new file; removed lines are not read", () => {
  const patch = [
    "diff --git a/app.ts b/app.ts",
    "--- a/app.ts",
    "+++ b/app.ts",
    "@@ -1,2 +1,3 @@",
    " const a = 1;",
    `-const old = "${keys.github}";`,
    `+const k = "${keys.stripe}";`,
    "+const fine = 2;",
    "@@ -10,0 +11,1 @@",
    `+const g = "${keys.google}";`,
    "diff --git a/.env.example b/.env.example",
    "--- /dev/null",
    "+++ b/.env.example",
    "@@ -0,0 +1,2 @@",
    j("+API_TO", "KEN=abc123"),
    "+API_TOKEN=$API_TOKEN",
  ].join("\n");
  assert.deepEqual(scanPatch(patch), [
    { file: "app.ts", line: 2, kind: "a key by its look" },
    { file: "app.ts", line: 11, kind: "a key by its look" },
    { file: ".env.example", line: 1, kind: "a setting's value" },
  ]);
});

test("scan: a text, line by line", () => {
  assert.deepEqual(scanText(`fine words\nthe key is ${keys.openai}\n`, "pr.md"), [{ file: "pr.md", line: 2, kind: "a key by its look" }]);
});

function silently(run) {
  const lines = [];
  const log = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  try {
    return { code: run(), out: lines.join("\n") };
  } finally {
    console.log = log;
  }
}

test("scan: the command says where and what, never the value, and exits 1", () => {
  const dir = mkdtempSync(join(tmpdir(), "office-scan-"));
  const file = join(dir, "pr.md");
  writeFileSync(file, `one\ntwo ${keys.aws} and ${jwt}\n`);
  const { code, out } = silently(() => main(["--text", file]));
  assert.equal(code, 1);
  assert.match(out, /pr\.md:2 · a key by its look/);
  assert.match(out, /pr\.md:2 · a token's shape \(JWT\)/);
  for (const value of [keys.aws, jwt, "ABCDEFGHIJKLMNOP"]) assert.ok(!out.includes(value), "a value was printed");
});

test("scan: a clean text exits 0", () => {
  const dir = mkdtempSync(join(tmpdir(), "office-scan-"));
  const file = join(dir, "pr.md");
  writeFileSync(file, "What it does. How it was tested. Nothing secret.\n");
  const { code, out } = silently(() => main(["--text", file]));
  assert.equal(code, 0);
  assert.match(out, /nothing found in 1 text file/);
});

test("scan: --diff reads a repository's added lines since a base, and a key file added there", () => {
  const repo = mkdtempSync(join(tmpdir(), "office-scan-repo-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=office", "-c", "user.email=office@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...args], { cwd: repo, encoding: "utf8" });
  git("init", "-q", "-b", "base");
  writeFileSync(join(repo, "a.ts"), "export const a = 1;\n");
  git("add", ".");
  git("commit", "-q", "-m", "base");
  git("switch", "-q", "-c", "change");
  writeFileSync(join(repo, "a.ts"), `export const a = 1;\nexport const k = "${keys.npm}";\n`);
  writeFileSync(join(repo, ".env"), "nothing that looks like a key\n");
  git("add", ".");
  git("commit", "-q", "-m", "change");
  const { code, out } = silently(() => main(["--diff", "base"], { cwd: repo }));
  assert.equal(code, 1);
  assert.match(out, /^\.env · a file whose name says it holds keys$/m);
  assert.match(out, /^a\.ts:2 · a key by its look$/m);
  assert.match(out, /2 found in 2 added lines since base/);
  assert.ok(!out.includes(keys.npm));
});

test("scan: it says when it cannot run", () => {
  assert.throws(() => main([]), /say what to scan/);
  assert.throws(() => main(["--diff", ""]), /wants the base/);
});
