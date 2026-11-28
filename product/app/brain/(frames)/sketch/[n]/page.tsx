// /brain/sketch/<issue>?screen=<i>&which=today|sketch — one screen of an order's sketch, alone, as the product would draw
// it: the product's own frame and parts, the sketch's made-up data. The order's page shows these in frames, and the
// sketch recipe (office/sketch/sketch.mjs) photographs them at phone and desktop width.
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { WORDS, langOf, LANG_COOKIE } from "../../../../../lib/words.ts";
import { readMap } from "../../../../../lib/brain/map.ts";
import { readOrder } from "../../../../../lib/brain/orders.ts";
import { SketchNodes } from "../../../../../lib/brain/sketch.tsx";

export default async function SketchFrame({ params, searchParams }: { params: Promise<{ n: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { n } = await params;
  const q = await searchParams;
  const screen = Number(Array.isArray(q.screen) ? q.screen[0] : (q.screen ?? "0"));
  const which = (Array.isArray(q.which) ? q.which[0] : q.which) === "today" ? "today" : "sketch";
  if (!/^\d+$/.test(n)) notFound();
  const order = readOrder(Number(n), readMap().screens.map((s) => s.id));
  const part = order?.sketch?.screens?.[screen];
  if (!part) notFound();
  const lang = langOf((await cookies()).get(LANG_COOKIE)?.value);
  return (
    <div className="stack" data-testid={`sketch-${which}`}>
      <SketchNodes nodes={part[which]} lang={lang} w={WORDS[lang]} />
    </div>
  );
}
