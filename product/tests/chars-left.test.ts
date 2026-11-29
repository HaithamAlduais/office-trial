// The line under «What happened»: how many characters are left, in both languages, digits with no separator.
import { test } from "node:test";
import assert from "node:assert/strict";
import { WORDS, charsLeftLine } from "../lib/words.ts";
import { WHAT_MAX } from "../lib/feedback.ts";

test("chars left: the line counts down from the box's limit, in English and in Arabic", () => {
  assert.equal(charsLeftLine(WORDS.en, 0, WHAT_MAX), "2000 characters left");
  assert.equal(charsLeftLine(WORDS.en, 52, WHAT_MAX), "1948 characters left");
  assert.equal(charsLeftLine(WORDS.ar, 35, WHAT_MAX), "باقي 1965 حرف");
  assert.equal(charsLeftLine(WORDS.en, WHAT_MAX, WHAT_MAX), "0 characters left");
  assert.equal(charsLeftLine(WORDS.ar, WHAT_MAX, WHAT_MAX), "باقي 0 حرف");
});
