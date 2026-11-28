// «/sign-in» — the made-up sign-in (brain/map.json, screen «sign-in»).
import { cookies } from "next/headers";
import { WORDS, langOf, LANG_COOKIE } from "../../lib/words.ts";
import { personFromValue, SESSION_COOKIE } from "../../lib/session.ts";
import { PageHeader } from "../../components/ui.tsx";
import { SignInChooser } from "../../components/SignInChooser.tsx";

export default async function SignInPage() {
  const jar = await cookies();
  const w = WORDS[langOf(jar.get(LANG_COOKIE)?.value)];
  const who = personFromValue(jar.get(SESSION_COOKIE)?.value);
  return (
    <>
      <PageHeader title={w.signInTitle} lead={w.signInLead} />
      <SignInChooser key={who?.id ?? "nobody"} current={who?.id ?? null} />
    </>
  );
}
