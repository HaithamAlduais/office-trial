// /brain/files/<path under brain/> — a picture of an order's sketch, as the sketch recipe saved it. Pictures only, and
// only from brain/orders/; served where /brain is served.
import { readFile } from "node:fs/promises";
import { brainDir, brainOn, inside } from "../../../../lib/brain/place.ts";

const KINDS: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }): Promise<Response> {
  if (!brainOn()) return new Response("Not found", { status: 404 });
  const { path } = await context.params;
  const rel = path.join("/");
  const kind = KINDS[rel.split(".").pop()?.toLowerCase() ?? ""];
  const full = rel.startsWith("orders/") && kind ? inside(brainDir(), rel) : null;
  if (!full) return new Response("Not found", { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(full)), { headers: { "content-type": kind, "cache-control": "no-store" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
