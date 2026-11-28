// The design system's rules that a machine can hold (brain/design.md): colours are tokens, sides are logical, and the
// tokens the styles use are the tokens there are.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tokensCss } from "../lib/tokens.ts";

const ROOT = join(import.meta.dirname, "..");
const css = readFileSync(join(ROOT, "app", "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function filesUnder(dir: string, ext: RegExp): string[] {
  return readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && ext.test(d.name))
    .map((d) => join(d.parentPath, d.name));
}

test("design: the styles write no colour; every colour is a token", () => {
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, "a colour by hex");
  assert.doesNotMatch(css, /\b(rgb|rgba|hsl|hsla|oklch|color-mix)\(/i, "a colour by function");
  assert.doesNotMatch(css, /:\s*(white|black|red|green|blue|gray|grey)\b/i, "a colour by name");
});

test("design: no screen or part writes a colour of its own", () => {
  for (const file of [...filesUnder("app", /\.tsx$/), ...filesUnder("components", /\.tsx$/)]) {
    const code = readFileSync(file, "utf8");
    assert.doesNotMatch(code, /#[0-9a-f]{6}\b|\brgba?\(/i, file);
  }
});

test("design: sides are logical, so Arabic mirrors itself", () => {
  assert.doesNotMatch(css, /\b(margin|padding|border)-(left|right)\b|\b(left|right)\s*:|text-align:\s*(left|right)/, "a physical side");
});

test("design: every variable the styles use is a token", () => {
  const defined = new Set([...tokensCss().matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
  for (const [, name] of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(defined.has(name), `${name} is no token`);
});
