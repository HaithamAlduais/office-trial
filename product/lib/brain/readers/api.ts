// The product's back-end routes for the Brain's generator (brain-ui/brain.mjs generate), read from app/api/**/route.ts
// as they are: each method a file exports, who may call it (the rule functions the file calls, asked for each role),
// the answers it can give (the statuses it writes), and the tests that ask it (the test files that import it).
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { rolesOf } from "./screens.ts";
import { mayDecide, mayRead, maySend } from "../../rules.ts";
import type { Person } from "../../people.ts";

const RULES: Record<string, (who: Person | null) => boolean> = { maySend, mayRead, mayDecide };
const slashed = (p: string) => p.split(sep).join("/");

function files(dir: string, match: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...files(full, match));
    else if (match(e.name)) out.push(full);
  }
  return out.sort();
}

export default function api(root: string) {
  const app = join(root, "product");
  const tests = [...files(join(app, "tests"), (n) => n.endsWith(".test.ts")), ...files(join(app, "e2e"), (n) => n.endsWith(".spec.ts"))].map((f) => ({ file: slashed(relative(root, f)), code: readFileSync(f, "utf8") }));
  const endpoints = [];
  for (const full of files(join(app, "app", "api"), (n) => n === "route.ts")) {
    const rel = slashed(relative(join(app, "app"), full));
    const path = `/${rel.split("/").slice(0, -1).join("/")}`;
    const code = readFileSync(full, "utf8");
    const heads = [...code.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)];
    for (const [i, m] of heads.entries()) {
      // each method's own body: from its head to the next one's
      const body = code.slice(m.index, heads[i + 1]?.index ?? code.length);
      // a gate is a rule the method refuses on («if (!mayRead(who))»); a rule asked only to say what may be done is not
      const rules = Object.keys(RULES).filter((name) => new RegExp(`!\\s*${name}\\(`).test(body));
      const roles = rules.length ? rolesOf((who) => rules.every((name) => RULES[name](who))) : ["public"];
      const answers = new Set([...body.matchAll(/\bjson\(([^;]*?)\);/g)].map((x) => Number(/,\s*(\d{3})\s*(?:,|$)/.exec(x[1])?.[1] ?? 200)));
      if (/\brefuse\(/.test(body)) [401, 403].forEach((s) => answers.add(s));
      endpoints.push({
        method: m[1],
        path,
        module: path.split("/")[2] ?? "api",
        file: `product/app/${rel}`,
        roles,
        rules,
        ai: false,
        answers: [...answers].sort(),
        tests: tests.filter((t) => t.code.includes(`app/${rel}`)).map((t) => t.file),
      });
    }
  }
  return { endpoints };
}
