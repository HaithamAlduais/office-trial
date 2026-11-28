// /brain and every page under it: the Brain's bundle, served as its own document (brain-ui/index.html), so neither the
// product's styles nor the bundle's meet. Beside it, from the same route:
//   /brain/ui/<file>           the bundle's script, style and words (brain-ui/)
//   /brain/data/<name>.json    the pages' data, as brain generate wrote it before the build (product/.brain/data/)
//   /brain/files/<path>        a picture: brain/shots/*.png, brain/orders/<n>/pictures/*.png
//   /brain/version.json        the commit this site serves, for programs (also /brain/version asked for JSON)
// The more specific routes beside this one (/brain/api/issues, /brain/designsystem/live, /brain/sketch/<n>) win over
// it. Where /brain is not served (lib/brain/place.ts brainOn), every address answers 404, even from a build that holds
// the data.
import { readFile } from "node:fs/promises";
import { brainDir, brainOn, bundleDir, dataDir, inside } from "../../../lib/brain/place.ts";

export const dynamic = "force-dynamic";

const UI: Record<string, string> = { "brain.js": "text/javascript; charset=utf-8", "brain.css": "text/css; charset=utf-8", "words.json": "application/json; charset=utf-8" };
const PICTURE = /^(shots\/[\w.-]+|orders\/\d+\/pictures\/[\w.-]+)\.png$/;
const headers = (type: string) => ({ "content-type": type, "cache-control": "no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" });
const notFound = () => new Response("Not found", { status: 404, headers: headers("text/plain; charset=utf-8") });

async function file(full: string | null, type: string): Promise<Response> {
  if (!full) return notFound();
  try {
    return new Response(new Uint8Array(await readFile(full)), { headers: headers(type) });
  } catch {
    return notFound();
  }
}

export async function GET(request: Request, context: { params: Promise<{ slug?: string[] }> }): Promise<Response> {
  if (!brainOn()) return notFound();
  const { slug = [] } = await context.params;
  const [head, ...rest] = slug;
  const tail = rest.join("/");
  if (head === "ui") return UI[tail] ? file(inside(bundleDir(), tail), UI[tail]) : notFound();
  if (head === "data") return /^[\w-]+\.json$/.test(tail) ? file(inside(dataDir(), tail), "application/json; charset=utf-8") : notFound();
  if (head === "files") return PICTURE.test(tail) ? file(inside(brainDir(), tail), "image/png") : notFound();
  const wantsJson = (request.headers.get("accept") ?? "").includes("application/json");
  if ((head === "version.json" && !rest.length) || (head === "version" && !rest.length && wantsJson)) return file(inside(dataDir(), "version.json"), "application/json; charset=utf-8");
  return file(inside(bundleDir(), "index.html"), "text/html; charset=utf-8");
}
