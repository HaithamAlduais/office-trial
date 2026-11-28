// The data's real schema: what a stored row is. The store refuses a row that breaks it, and the Brain's page /brain/db
// is drawn from it (with the notes of brain/db.md), so the page cannot drift from the data. A check holds the notes to
// the schema: product/tests/brain-db.test.ts.
import { CONTACT_MAX, ID, SCREENS, STATES, WHAT_MAX } from "./feedback.ts";
import { PEOPLE } from "./people.ts";

export type Column = {
  name: string;
  type: "id" | "text" | "choice" | "time" | "person" | "steps";
  required: boolean;
  max?: number;
  values?: readonly string[];
};

export type Table = { name: string; key: string | null; columns: Column[] };

const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;

export const TABLES: readonly Table[] = [
  {
    name: "feedback",
    key: "id",
    columns: [
      { name: "id", type: "id", required: true },
      { name: "what", type: "text", required: true, max: WHAT_MAX },
      { name: "screen", type: "choice", required: true, values: SCREENS },
      { name: "contact", type: "text", required: false, max: CONTACT_MAX },
      { name: "state", type: "choice", required: true, values: STATES },
      { name: "at", type: "time", required: true },
      { name: "by", type: "person", required: false },
      { name: "history", type: "steps", required: true },
    ],
  },
  {
    name: "step",
    key: null,
    columns: [
      { name: "state", type: "choice", required: true, values: STATES },
      { name: "by", type: "person", required: true },
      { name: "at", type: "time", required: true },
    ],
  },
];

export const tableNamed = (name: string): Table | undefined => TABLES.find((t) => t.name === name);

/** What is wrong with a row of a table, by the schema: nothing when it is right. */
export function problemsOf(tableName: string, row: unknown): string[] {
  const table = tableNamed(tableName);
  if (!table) return [`no table «${tableName}»`];
  if (row === null || typeof row !== "object" || Array.isArray(row)) return ["not a row"];
  const r = row as Record<string, unknown>;
  const out: string[] = [];
  for (const extra of Object.keys(r)) if (!table.columns.some((c) => c.name === extra)) out.push(`«${extra}» is no column of ${table.name}`);
  for (const c of table.columns) {
    const v = r[c.name];
    if (v === null || v === undefined) {
      if (c.required) out.push(`«${c.name}» is missing`);
      continue;
    }
    if (c.type === "id" && !(typeof v === "string" && ID.test(v))) out.push(`«${c.name}» is not an id`);
    if (c.type === "text" && !(typeof v === "string" && v.trim().length > 0 && v.length <= (c.max ?? Infinity))) out.push(`«${c.name}» is not a text of 1 to ${c.max} characters`);
    if (c.type === "choice" && !(typeof v === "string" && (c.values ?? []).includes(v))) out.push(`«${c.name}» is none of ${(c.values ?? []).join(", ")}`);
    if (c.type === "time" && !(typeof v === "string" && TIME.test(v))) out.push(`«${c.name}» is not a time`);
    if (c.type === "person" && !PEOPLE.some((p) => p.id === v)) out.push(`«${c.name}» is none of the people`);
    if (c.type === "steps") {
      if (!Array.isArray(v)) out.push(`«${c.name}» is not a list`);
      else v.forEach((step, n) => out.push(...problemsOf("step", step).map((p) => `${c.name}[${n}]: ${p}`)));
    }
  }
  return out;
}
