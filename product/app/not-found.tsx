import Link from "next/link";
import { cookies } from "next/headers";
import { WORDS, langOf, LANG_COOKIE } from "../lib/words.ts";

export default async function NotFound() {
  const w = WORDS[langOf((await cookies()).get(LANG_COOKIE)?.value)];
  return (
    <div className="stack">
      <p className="note">{w.notFound}</p>
      <Link href="/">{w.navSend}</Link>
    </div>
  );
}
