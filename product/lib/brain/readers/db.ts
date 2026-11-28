// The data's tables for the Brain's generator (brain-ui/brain.mjs generate), read from the schema the store enforces
// (lib/schema.ts). brain/db.md adds the why; brain check fails when a table or a column has no note there, or a note
// names one that is gone.
import { TABLES, type Column } from "../../schema.ts";

const flagsOf = (c: Column, key: string | null): string[] => [
  ...(c.name === key ? ["pk"] : []),
  ...(c.required ? ["required"] : []),
  ...(c.max ? [`≤ ${c.max}`] : []),
  ...(c.values ? [c.values.join(" | ")] : []),
  ...(c.type === "person" ? ["→ people"] : []),
  ...(c.type === "steps" ? ["→ step"] : []),
];

export default function db() {
  return {
    tables: Object.fromEntries(
      TABLES.map((t) => [
        t.name,
        {
          module: "feedback",
          file: "product/lib/schema.ts",
          columns: t.columns.map((c) => ({ name: c.name, type: c.type, flags: flagsOf(c, t.key) })),
          policies: [],
          writers: [],
          readers: [],
        },
      ]),
    ),
  };
}
