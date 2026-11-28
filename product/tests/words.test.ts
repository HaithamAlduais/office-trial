// Both languages, complete: the same keys, no empty word, the same {places}, and Arabic written in Arabic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { WORDS } from "../lib/words.ts";
import { SCREENS, STATES } from "../lib/feedback.ts";
import { ROLES } from "../lib/people.ts";

const places = (word: string) => [...word.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test("words: English and Arabic hold the same keys, none empty, with the same {places}", () => {
  const en = WORDS.en as Record<string, string>;
  const ar = WORDS.ar as Record<string, string>;
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) {
    assert.ok(en[key].trim(), `en.${key} is empty`);
    assert.ok(ar[key].trim(), `ar.${key} is empty`);
    assert.deepEqual(places(ar[key]), places(en[key]), `the places of «${key}»`);
  }
});

test("words: every Arabic word but the language switch's own name is in Arabic letters", () => {
  for (const [key, word] of Object.entries(WORDS.ar)) {
    if (key === "otherLanguage") continue;
    assert.match(word, /[؀-ۿ]/, `ar.${key}`);
  }
});

test("words: every screen, state and role has its name in both languages", () => {
  for (const lang of ["en", "ar"] as const) {
    const w = WORDS[lang] as Record<string, string>;
    for (const s of SCREENS) assert.ok(w[`screen_${s}`], `${lang} screen_${s}`);
    for (const s of STATES) assert.ok(w[`state_${s}`], `${lang} state_${s}`);
    for (const r of ROLES) assert.ok(w[`role_${r}`] && w[`roleSays_${r}`], `${lang} role_${r}`);
  }
});
