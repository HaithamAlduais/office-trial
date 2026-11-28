import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import "./globals.css";
import { tokensCss } from "../lib/tokens.ts";
import { WORDS, dirOf, fill, langOf, LANG_COOKIE } from "../lib/words.ts";
import { personFromValue, SESSION_COOKIE } from "../lib/session.ts";
import { WordsProvider } from "../components/Words.tsx";
import { LanguageSwitch, NavLink, SignOutButton } from "../components/HeaderControls.tsx";

export const metadata: Metadata = {
  title: "Feedback inbox · صندوق الملاحظات",
  description: "A made-up product for trying an office of AI agents.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const lang = langOf(jar.get(LANG_COOKIE)?.value);
  const w = WORDS[lang];
  const who = personFromValue(jar.get(SESSION_COOKIE)?.value);
  return (
    <html lang={lang} dir={dirOf(lang)}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: tokensCss() }} />
      </head>
      <body>
        <WordsProvider lang={lang}>
          <div className="site-header">
            <div className="site-header-inner">
              <Link className="site-name" href="/">
                {w.product}
              </Link>
              <nav className="site-nav" aria-label={w.product}>
                <NavLink href="/">{w.navSend}</NavLink>
                <NavLink href="/inbox">{w.navInbox}</NavLink>
                <NavLink href="/design">{w.navDesign}</NavLink>
              </nav>
              <div className="site-person">
                {who ? (
                  <>
                    <span data-testid="signed-in-as">{fill(w.signedInAs, { name: who.name[lang] })}</span>
                    <SignOutButton />
                  </>
                ) : (
                  <Link href="/sign-in">{w.navSignIn}</Link>
                )}
                <LanguageSwitch />
              </div>
            </div>
          </div>
          <main className="site-main">{children}</main>
          <footer className="site-footer">{w.madeUp}</footer>
        </WordsProvider>
      </body>
    </html>
  );
}
