// The sketch recipe's own parts: which pictures a sketch has, and the comment it leaves on the issue.
import { test } from "node:test";
import assert from "node:assert/strict";
import { commentFor, pictureNames } from "./sketch.mjs";

const office = { repo: "owner/repo", testBranch: "test", testSite: "" };
const screens = {
  issue: 10,
  version: 2,
  title: { en: "Counts in the inbox", ar: "الأعداد في الوارد" },
  kind: "screens",
  screens: [{ screen: "inbox", state: "list", say: { en: "Three badges.", ar: "ثلاث شارات." }, today: [], sketch: [] }],
};

test("sketch: a sketch of screens has eight pictures a screen; a note has none", () => {
  const names = pictureNames(screens).map((p) => p.file);
  assert.equal(names.length, 8);
  assert.ok(names.includes("inbox.list.before.390.en.png") && names.includes("inbox.list.after.1280.ar.png"), names.join(" "));
  assert.deepEqual(pictureNames({ ...screens, kind: "note", screens: undefined }), []);
});

test("sketch: the comment names the version, the Brain link and every picture, on the test branch", () => {
  const c = commentFor(screens, office);
  assert.match(c, /\*\*The sketch of #10, version 2:\*\* Counts in the inbox · الأعداد في الوارد/);
  assert.match(c, /The Brain link: https:\/\/github\.com\/owner\/repo\/tree\/test\/brain\/orders\/10/);
  assert.equal((c.match(/raw\.githubusercontent\.com\/owner\/repo\/test\/brain\/orders\/10\/pictures\//g) ?? []).length, 8);
  assert.match(commentFor(screens, { ...office, testSite: "https://test.example/" }), /The Brain link: https:\/\/test\.example\/brain\/orders\/10/);
});

test("sketch: a note's comment holds its before and after, in both languages", () => {
  const c = commentFor({ ...screens, kind: "note", screens: undefined, note: { before: { en: "Old words.", ar: "كلمات قديمة." }, after: { en: "New words.", ar: "كلمات جديدة." } } }, office);
  assert.match(c, /\| Old words\. \| New words\. \|/);
  assert.match(c, /\| كلمات قديمة\. \| كلمات جديدة\. \|/);
  assert.doesNotMatch(c, /raw\.githubusercontent/);
});
