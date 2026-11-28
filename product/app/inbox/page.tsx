// «/inbox» — the list, for members and admins (brain/map.json, screen «inbox»). The route decides who sees it.
import { cookies } from "next/headers";
import { WORDS, langOf, LANG_COOKIE } from "../../lib/words.ts";
import { PageHeader } from "../../components/ui.tsx";
import { InboxList } from "../../components/InboxList.tsx";

export default async function InboxPage() {
  const w = WORDS[langOf((await cookies()).get(LANG_COOKIE)?.value)];
  return (
    <>
      <PageHeader title={w.inboxTitle} lead={w.inboxLead} />
      <InboxList />
    </>
  );
}
