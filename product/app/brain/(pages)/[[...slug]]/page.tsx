// /brain and every page under it, drawn by one renderer from the page's reader (lib/brain/pages.tsx).
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { WORDS, langOf, LANG_COOKIE } from "../../../../lib/words.ts";
import { BrainView, readPage } from "../../../../lib/brain/pages.tsx";

export default async function BrainPage({ params, searchParams }: { params: Promise<{ slug?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug = [] } = await params;
  const raw = await searchParams;
  const query = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? (v[0] ?? "") : (v ?? "")]));
  const lang = langOf((await cookies()).get(LANG_COOKIE)?.value);
  const w = WORDS[lang];
  const page = await readPage({ slug, query, lang, w });
  if (!page) notFound();
  return <BrainView page={page} w={w} />;
}
