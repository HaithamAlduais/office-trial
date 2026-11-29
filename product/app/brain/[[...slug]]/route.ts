// /brain and every page under it, written by the Brain's connect (office/connect/connect.mjs): the Brain's bundle,
// served as its own document (brain-ui/index.html at the repository's root), so neither the product's styles nor the
// bundle's meet. Beside it, from the same route:
//   /brain/ui/<file>           the bundle's script, style and words
//   /brain/data/<name>.json    the pages' data, as `node brain-ui/brain.mjs generate --data` wrote it before the build
//   /brain/files/<path>        a picture: brain/shots/*.png, brain/orders/<n>/pictures/*.png
//   /brain/version.json        the commit this site serves, for programs
// /brain is served on a developer's machine, and on a production build only where BRAIN_ROUTE is 1 (the test site sets
// it; the live site does not). Everywhere else every address answers 404, even from a build that holds the data.
// A route of the product's own beside this one (a more specific path under /brain) wins over it.
import { readFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";

export const dynamic = "force-dynamic";

// the repository's root, from the app's folder (where the product's server runs): ..
const repoDir = (): string => resolve(/* turbopackIgnore: true */ process.env.BRAIN_REPO_DIR || join(/* turbopackIgnore: true */ process.cwd(), ".."));
const on = (): boolean => process.env.BRAIN_ROUTE === "1" || process.env.NODE_ENV !== "production";

const UI: Record<string, string> = { "brain.js": "text/javascript; charset=utf-8", "brain.css": "text/css; charset=utf-8", "words.json": "application/json; charset=utf-8" };
const PICTURE = /^(shots\/[\w.-]+|orders\/\d+\/pictures\/[\w.-]+)\.(png|jpg)$/;
const headers = (type: string) => ({ "content-type": type, "cache-control": "no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" });
const notFound = () => new Response("Not found", { status: 404, headers: headers("text/plain; charset=utf-8") });

/** A path under `root`, or null when `rel` would leave it. */
function inside(root: string, rel: string): string | null {
  const full = resolve(root, rel);
  const back = relative(root, full);
  return back.startsWith("..") || isAbsolute(back) ? null : full;
}

async function file(full: string | null, type: string): Promise<Response> {
  if (!full) return notFound();
  try {
    return new Response(new Uint8Array(await readFile(full)), { headers: headers(type) });
  } catch {
    return notFound();
  }
}

export async function GET(request: Request, context: { params: Promise<{ slug?: string[] }> }): Promise<Response> {
  if (!on()) return notFound();
  const { slug = [] } = await context.params;
  if (slug.some((s) => s === "." || s === ".." || s.includes("/") || s.includes("\\"))) return notFound();
  const [head, ...rest] = slug;
  const tail = rest.join("/");
  const root = repoDir();
  const data = join(root, "product", ".brain", "data");
  if (head === "ui") return UI[tail] ? file(inside(join(root, "brain-ui"), tail), UI[tail]) : notFound();
  if (head === "data") return /^[\w-]+\.json$/.test(tail) ? file(inside(data, tail), "application/json; charset=utf-8") : notFound();
  if (head === "files") return PICTURE.test(tail) ? file(inside(join(root, "brain"), tail), tail.endsWith(".jpg") ? "image/jpeg" : "image/png") : notFound();
  const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
  if ((head === "version.json" && !rest.length) || (head === "version" && !rest.length && wantsJson)) return file(inside(data, "version.json"), "application/json; charset=utf-8");
  return file(join(root, "brain-ui", "index.html"), "text/html; charset=utf-8");
}
