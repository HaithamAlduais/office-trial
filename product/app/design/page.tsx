// «/design» — the design system on one page: its tokens and its five parts (brain/map.json, screen «design»).
import { cookies } from "next/headers";
import { WORDS, langOf, LANG_COOKIE } from "../../lib/words.ts";
import { PageHeader } from "../../components/ui.tsx";
import { DesignSheet } from "../../components/DesignSheet.tsx";

export default async function DesignPage() {
  const w = WORDS[langOf((await cookies()).get(LANG_COOKIE)?.value)];
  return (
    <>
      <PageHeader title={w.designTitle} lead={w.designLead} />
      <DesignSheet w={w} />
    </>
  );
}
