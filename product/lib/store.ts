// Where feedback is kept, behind one small interface. Today: one JSON file, for local runs and tests. A hosted store
// is a later step; it implements the same four calls. Only the routes under app/api use this file.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Feedback } from "./feedback.ts";
import { problemsOf } from "./schema.ts";

export interface FeedbackStore {
  /** Every item, newest first. */
  list(): Promise<Feedback[]>;
  get(id: string): Promise<Feedback | null>;
  add(item: Feedback): Promise<void>;
  /** Changes one item in one step: `change` gives the new item, or a word that says why it may not change (then
   *  nothing is written). Null when there is no such item. */
  update(id: string, change: (item: Feedback) => Feedback | string): Promise<Feedback | string | null>;
}

type Shape = { items: Feedback[] };

const RETRIES = 5;

/** The rows, each held to the schema (lib/schema.ts): a store that holds a wrong row says so and is not used. */
function checked(data: Shape, file: string): Shape {
  if (!data || !Array.isArray(data.items)) throw new Error(`${file} holds no list of items`);
  data.items.forEach((item, n) => {
    const wrong = problemsOf("feedback", item);
    if (wrong.length) throw new Error(`${file}, item ${n + 1}: ${wrong.join("; ")}`);
  });
  return data;
}

// One queue per file for the whole process: route modules may be loaded more than once, the file is one.
const queues = ((globalThis as { __inboxQueues?: Map<string, Promise<unknown>> }).__inboxQueues ??= new Map());

function inTurn<T>(file: string, work: () => Promise<T>): Promise<T> {
  const before = queues.get(file) ?? Promise.resolve();
  const mine = before.then(work, work);
  queues.set(file, mine.catch(() => undefined));
  return mine;
}

async function moveInto(from: string, to: string): Promise<void> {
  // On Windows a reader (an indexer, a scanner) may hold the file for a moment: try again a few times.
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (attempt >= RETRIES || (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES")) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
    }
  }
}

let written = 0;

export function fileStore(file: string, seedFile?: string): FeedbackStore {
  async function read(): Promise<Shape> {
    try {
      return checked(JSON.parse(await readFile(file, "utf8")) as Shape, file);
    } catch (error) {
      if ((error as { code?: string }).code !== "ENOENT") throw error;
      const seed: Shape = seedFile ? checked(JSON.parse(await readFile(seedFile, "utf8")) as Shape, seedFile) : { items: [] };
      await write(seed);
      return seed;
    }
  }
  async function write(data: Shape): Promise<void> {
    checked(data, file);
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.${++written}.tmp`;
    await writeFile(temp, JSON.stringify(data, null, 2) + "\n", "utf8");
    await moveInto(temp, file);
  }
  return {
    list: () => inTurn(file, async () => [...(await read()).items].sort((a, b) => b.at.localeCompare(a.at))),
    get: (id) => inTurn(file, async () => (await read()).items.find((x) => x.id === id) ?? null),
    add: (item) =>
      inTurn(file, async () => {
        const data = await read();
        await write({ items: [...data.items, item] });
      }),
    update: (id, change) =>
      inTurn(file, async () => {
        const data = await read();
        const at = data.items.findIndex((x) => x.id === id);
        if (at < 0) return null;
        const next = change(data.items[at]);
        if (typeof next === "string") return next;
        if (next !== data.items[at]) {
          const items = [...data.items];
          items[at] = next;
          await write({ items });
        }
        return next;
      }),
  };
}

const stores = ((globalThis as { __inboxStores?: Map<string, FeedbackStore> }).__inboxStores ??= new Map());

/** The store this process uses: the file INBOX_FILE names, else .data/inbox.json; it starts from data/seed.json. */
export function store(): FeedbackStore {
  const file = process.env.INBOX_FILE || join(process.cwd(), ".data", "inbox.json");
  let found = stores.get(file);
  if (!found) {
    found = fileStore(file, join(process.cwd(), "data", "seed.json"));
    stores.set(file, found);
  }
  return found;
}
