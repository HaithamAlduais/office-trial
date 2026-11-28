// /brain/designsystem/live?part=<part>&lang=<en|ar>&dir=<rtl|ltr> — the design system's parts drawn live by the
// product's own code, for the Brain's page /brain/designsystem, which frames it on the same origin and reads the
// tokens from its root style. Each part sits inside an element data-kit-part; «part» draws one, «none» none. The
// product's header and footer are not drawn here. Served only where /brain is (app/brain/layout.tsx).
import { cookies } from "next/headers";
import { WORDS, dirOf, langOf, LANG_COOKIE } from "../../../../lib/words.ts";
import { KitParts } from "../../../../components/DesignSheet.tsx";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LiveKit({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const lang = langOf(one(q.lang) ?? (await cookies()).get(LANG_COOKIE)?.value);
  const dir = one(q.dir) === "ltr" || one(q.dir) === "rtl" ? one(q.dir) : dirOf(lang);
  const part = one(q.part);
  return (
    <div data-brain-live lang={lang} dir={dir} className="stack">
      <style>{".site-header,.site-footer{display:none}.site-main{padding-block:var(--space-3)}"}</style>
      {part === "none" ? null : <KitParts w={WORDS[lang]} only={part} />}
    </div>
  );
}
