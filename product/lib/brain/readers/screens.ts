// What the router cannot say about the product's screens, for the Brain's generator (brain-ui/brain.mjs generate):
// who may open each one, asked of the product's own rule functions; its names, in the product's own words; its
// module; and its states. The generator finds the screens themselves in app/**/page.tsx, and reads this file by its
// place in brain/office.json («readers»). One entry for each page; brain check fails on a page without its names.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PEOPLE, ROLES } from "../../people.ts";
import { mayRead, maySend } from "../../rules.ts";
import { LANG_COOKIE, LANGS, WORDS, type WordKey } from "../../words.ts";
import type { Person } from "../../people.ts";

type Names = { en: string; ar: string };
type State = { id: string; en: string; ar: string };
type Fact = { key: string; module: string; mayOpen: (who: Person | null) => boolean; states: State[] };

const named = (key: WordKey): Names => ({ en: WORDS.en[key], ar: WORDS.ar[key] });

/** Who may open a screen: «public» when someone signed out may, else every role whose person may. */
export function rolesOf(mayOpen: (who: Person | null) => boolean): string[] {
  if (mayOpen(null)) return ["public"];
  return ROLES.filter((role) => PEOPLE.some((p) => p.role === role && mayOpen(p)));
}

// The page /inbox and /inbox/[id] show what GET /api/feedback answers, which rule 2 (mayRead) keeps; the others show
// to anyone, as rule 1 (maySend) lets anyone send.
const anyone = maySend;
const SCREENS: Record<string, Fact> = {
  "/": {
    key: "send",
    module: "feedback",
    mayOpen: anyone,
    states: [
      { id: "form", en: "the form", ar: "النموذج" },
      { id: "sending", en: "sending", ar: "جارٍ الإرسال" },
      { id: "error-what", en: "error: what happened is missing or too long", ar: "خطأ: «ماذا حدث» فارغ أو طويل جدًّا" },
      { id: "error", en: "error: something went wrong", ar: "خطأ: حدث خلل" },
      { id: "thanks", en: "thank you", ar: "شكرًا لك" },
    ],
  },
  "/inbox": {
    key: "inbox",
    module: "feedback",
    mayOpen: mayRead,
    states: [
      { id: "loading", en: "loading", ar: "جارٍ التحميل" },
      { id: "sign-in-first", en: "sign in first (nobody signed in)", ar: "ادخل أولًا (لا أحد مسجّل)" },
      { id: "refused", en: "refused (a user)", ar: "مرفوض (مستخدم)" },
      { id: "error", en: "error", ar: "خطأ" },
      { id: "empty", en: "empty", ar: "فارغ" },
      { id: "list", en: "the list", ar: "القائمة" },
    ],
  },
  "/inbox/[id]": {
    key: "item",
    module: "feedback",
    mayOpen: mayRead,
    states: [
      { id: "loading", en: "loading", ar: "جارٍ التحميل" },
      { id: "sign-in-first", en: "sign in first", ar: "ادخل أولًا" },
      { id: "refused", en: "refused (a user)", ar: "مرفوض (مستخدم)" },
      { id: "not-found", en: "not found", ar: "غير موجودة" },
      { id: "error", en: "error", ar: "خطأ" },
      { id: "read-only", en: "read only (a member)", ar: "للقراءة فقط (عضو)" },
      { id: "new", en: "New, with Accept and Close (an admin)", ar: "جديدة، مع «اقبل» و«أغلق» (مشرف)" },
      { id: "accepted", en: "Accepted, with Close (an admin)", ar: "مقبولة، مع «أغلق» (مشرف)" },
      { id: "closed", en: "Closed: nothing to press", ar: "مغلقة: لا شيء يُضغط" },
      { id: "refused-closed", en: "refused by the route: it is closed", ar: "رفضها المسار: إنها مغلقة" },
    ],
  },
  "/sign-in": {
    key: "sign-in",
    module: "account",
    mayOpen: anyone,
    states: [
      { id: "signed-out", en: "not signed in", ar: "غير مسجّل" },
      { id: "signed-in", en: "signed in as one of the three", ar: "مسجّل باسم أحد الثلاثة" },
      { id: "error", en: "error", ar: "خطأ" },
    ],
  },
  "/design": {
    key: "design",
    module: "design",
    mayOpen: anyone,
    states: [{ id: "one", en: "one state: the tokens and the five parts", ar: "حالة واحدة: الرموز والأجزاء الخمسة" }],
  },
};

const MODULES: Record<string, { line: string; names: Names }> = {
  feedback: { line: "Send feedback, read it, accept or close it.", names: { en: "Feedback", ar: "الملاحظات" } },
  account: { line: "The made-up sign-in: one of three made-up people.", names: { en: "Sign-in", ar: "الدخول" } },
  design: { line: "The design system on one page.", names: { en: "Design system", ar: "نظام التصميم" } },
};

export default function screens(root: string) {
  // a screen with a parameter is pictured with a real item of the seed: the first one
  const seed = JSON.parse(readFileSync(join(root, "product", "data", "seed.json"), "utf8")) as { items: { id: string }[] };
  return {
    product: named("product"),
    languages: [...LANGS],
    // the cookie the product reads the language from: the pictures are taken in each language through it
    langCookie: LANG_COOKIE,
    start: "/",
    modules: MODULES,
    screens: Object.fromEntries(
      Object.entries(SCREENS).map(([path, f]) => [
        path,
        {
          module: f.module,
          screen: f.key,
          roles: rolesOf(f.mayOpen),
          names: named(`screen_${f.key}` as WordKey),
          states: f.states,
          sample: path.includes("[id]") ? { id: seed.items[0]?.id ?? "id" } : null,
        },
      ]),
    ),
  };
}
