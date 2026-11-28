// «/» — send feedback (brain/map.json, screen «send»).
import { cookies } from "next/headers";
import { WORDS, langOf, LANG_COOKIE } from "../lib/words.ts";
import { PageHeader } from "../components/ui.tsx";
import { SendForm } from "../components/SendForm.tsx";

export default async function SendPage() {
  const w = WORDS[langOf((await cookies()).get(LANG_COOKIE)?.value)];
  return (
    <>
      <PageHeader title={w.sendTitle} lead={w.sendLead} />
      <SendForm />
    </>
  );
}
