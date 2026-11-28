"use client";
// The page's language, for the parts that run in the browser. The root layout reads it from its cookie and sets it here.
import { createContext, useContext, type ReactNode } from "react";
import { WORDS, type Lang, type Words } from "../lib/words.ts";

const WordsContext = createContext<{ lang: Lang; w: Words }>({ lang: "en", w: WORDS.en });

export function WordsProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <WordsContext value={{ lang, w: WORDS[lang] }}>{children}</WordsContext>;
}

export const useWords = () => useContext(WordsContext);

/** A date and time in the page's language. */
export function when(at: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(new Date(at));
}
