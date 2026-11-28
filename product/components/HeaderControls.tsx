"use client";
// The header's two presses: the language switch and «Sign out».
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { LANG_COOKIE, type Lang } from "../lib/words.ts";
import { useWords } from "./Words.tsx";

export function LanguageSwitch() {
  const { lang, w } = useWords();
  const router = useRouter();
  const other: Lang = lang === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      className="button button-quiet"
      lang={other}
      aria-label={w.otherLanguageName}
      data-testid="language-switch"
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${other}; Path=/; Max-Age=31536000; SameSite=Lax`;
        router.refresh();
      }}
    >
      {w.otherLanguage}
    </button>
  );
}

export function SignOutButton() {
  const { w } = useWords();
  const router = useRouter();
  const path = usePathname();
  const [busy, start] = useTransition();
  return (
    <button
      type="button"
      className="button button-quiet"
      disabled={busy}
      onClick={() =>
        start(async () => {
          await fetch("/api/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
          router.replace(path === "/sign-in" ? "/sign-in" : path);
          router.refresh();
        })
      }
    >
      {w.signOut}
    </button>
  );
}

export function NavLink({ href, children }: { href: string; children: string }) {
  const path = usePathname();
  const here = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={here ? "page" : undefined}>
      {children}
    </Link>
  );
}
