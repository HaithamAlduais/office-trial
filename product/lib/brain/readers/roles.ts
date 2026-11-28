// The product's roles for the Brain's generator (brain-ui/brain.mjs generate), in the order of lib/people.ts: each
// with its label in both languages (the product's own words), its home screen and its made-up people; and the gate,
// what a person who may not open a screen sees, as the product's pages answer it.
import { PEOPLE, ROLES } from "../../people.ts";
import { WORDS, type WordKey } from "../../words.ts";

export default function roles() {
  return {
    roles: ROLES.map((id) => ({
      id,
      label: { en: WORDS.en[`role_${id}` as WordKey], ar: WORDS.ar[`role_${id}` as WordKey] },
      home: id === "user" ? "/" : "/inbox",
      people: PEOPLE.filter((p) => p.role === id).map((p) => ({ id: p.id, name: p.name })),
    })),
    gate: {
      signedOut: { en: "A screen that needs a role asks the person to sign in first, with a link to /sign-in (401 from the route).", ar: "الشاشة التي تحتاج دورًا تطلب الدخول أولًا، برابط إلى ‎/sign-in (401 من المسار)." },
      noRole: { en: "No one: every person of the made-up sign-in has a role.", ar: "لا أحد: لكل شخص في الدخول التجريبي دور." },
      wrongRole: { en: "A user who opens the inbox is refused: the page says so and shows no item (403 from the route).", ar: "المستخدم الذي يفتح الوارد يُرفض: تقول الصفحة ذلك ولا تعرض أي ملاحظة (403 من المسار)." },
    },
  };
}
