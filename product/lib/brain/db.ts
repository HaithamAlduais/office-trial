// The data's notes (brain/db.md) beside its real schema (product/lib/schema.ts). /brain/db draws the schema and adds
// the notes; dbDrift() says where the two differ: the page shows it, and a check (product/tests/brain-db.test.ts) fails
// on it, so the page cannot drift from the data.
import { join } from "node:path";
import { TABLES, type Table } from "../schema.ts";
import { brainDir, readText } from "./place.ts";

export type DbNotes = { intro: string; tables: { name: string; about: string; columns: Record<string, string> }[] };

/** brain/db.md, read: «## <table>», its words, then «- `column`: note» lines. */
export function readDbNotes(source: string | null = readText(join(brainDir(), "db.md"))): DbNotes {
  const notes: DbNotes = { intro: "", tables: [] };
  if (!source) return notes;
  let table: DbNotes["tables"][number] | null = null;
  const intro: string[] = [];
  for (const line of source.replace(/\r\n?/g, "\n").split("\n")) {
    const head = /^##\s+`?([\w-]+)`?\s*$/.exec(line);
    if (head) {
      table = { name: head[1], about: "", columns: {} };
      notes.tables.push(table);
      continue;
    }
    const column = /^\s*-\s+`([\w-]+)`\s*[:—-]\s*(.+)$/.exec(line);
    if (table && column) table.columns[column[1]] = column[2].trim();
    else if (table && line.trim() && !line.startsWith("#")) table.about = `${table.about} ${line.trim()}`.trim();
    else if (!table && line.trim() && !line.startsWith("# ")) intro.push(line.trim());
  }
  notes.intro = intro.join(" ");
  return notes;
}

/** Where the notes and the schema differ, one line each; none when they agree. */
export function dbDrift(tables: readonly Table[] = TABLES, notes: DbNotes = readDbNotes()): string[] {
  const out: string[] = [];
  for (const t of tables) {
    const n = notes.tables.find((x) => x.name === t.name);
    if (!n) {
      out.push(`the table «${t.name}» has no notes in brain/db.md`);
      continue;
    }
    for (const c of t.columns) if (!n.columns[c.name]) out.push(`the column «${t.name}.${c.name}» has no note in brain/db.md`);
    for (const c of Object.keys(n.columns)) if (!t.columns.some((x) => x.name === c)) out.push(`brain/db.md has a note for «${t.name}.${c}», which is no column of the schema`);
  }
  for (const n of notes.tables) if (!tables.some((t) => t.name === n.name)) out.push(`brain/db.md has notes for a table «${n.name}» the schema does not have`);
  return out;
}
