// The Brain's frame: its pages in one list beside the page.
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { WORDS, langOf, LANG_COOKIE } from "../../../lib/words.ts";
import { PAGES } from "../../../lib/brain/pages.tsx";

export default async function BrainFrame({ children }: { children: ReactNode }) {
  const w = WORDS[langOf((await cookies()).get(LANG_COOKIE)?.value)];
  return (
    <div className="brain">
      <nav className="brain-nav" aria-label={w.brainPages}>
        <Link href="/brain" className="brain-nav-title">
          {w.brain}
        </Link>
        <ul>
          {PAGES.map((p) => (
            <li key={p.slug}>
              <Link href={p.slug ? `/brain/${p.slug}` : "/brain"}>{w[p.word]}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="brain-page">{children}</div>
    </div>
  );
}
