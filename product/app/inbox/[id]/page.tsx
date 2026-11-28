// «/inbox/[id]» — one item: Accept and Close for an admin, read only for a member (brain/map.json, screen «item»).
import { cookies } from "next/headers";
import { WORDS, langOf, LANG_COOKIE } from "../../../lib/words.ts";
import { PageHeader } from "../../../components/ui.tsx";
import { ItemView } from "../../../components/ItemView.tsx";

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = WORDS[langOf((await cookies()).get(LANG_COOKIE)?.value)];
  return (
    <>
      <PageHeader title={w.itemTitle} />
      <ItemView id={id} />
    </>
  );
}
