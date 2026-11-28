# AGENTS.md

The index for any agent, or person, working in this repository. Read it first; it says where things are and how to run the checks.

This repository is **a made-up product for trying an office of AI agents**. Nothing in it is a real product, a real person or real data. It is public: write nothing private here, no key, no real name and no real address.

## Where things are

| Path | What it is |
|---|---|
| `product/` | The product, «Feedback inbox»: Next.js (App Router), TypeScript, npm. |
| `product/app/` | The five screens (`page.tsx`) and the back end (`api/**/route.ts`). |
| `product/lib/` | The rules (`rules.ts`), the store (`store.ts`), the signed cookie (`session.ts`), the words in both languages (`words.ts`) and the design tokens (`tokens.ts`). |
| `product/components/` | The design system's five parts (`ui.tsx`) and the screens' parts that run in the browser. |
| `product/tests/` | The unit tests. Each of the four rules has its own test, which asks the route directly. |
| `product/e2e/` | The browser journeys (Playwright). |
| `brain/map.json` | The product's map: each screen, its route, its names in both languages, who may use it, what it reads and writes, and its states. Also each route and each rule. |
| `brain/rules.md` | The four rules, in plain words, and where a rule lives. |
| `brain/design.md` | The design system's rules. |
| `office/` | The office's own kit. Today it holds only the scan for secrets. |
| `.github/workflows/` | The gate: `checks.yml` and `words.yml`. |

## Before you change something

1. **Find the screen in `brain/map.json`.** It names the page, the routes, and the rules involved.
2. **A rule is kept by the back end alone.** It lives in `product/lib/rules.ts` and is called by a route under `product/app/api/`. A page asks the route and shows its answer; it never decides a rule. The lint stops a page or a part that imports `lib/rules` or `lib/store`.
3. **Use the design system.** Use the five parts and the tokens, with no colour of your own and no left or right (use logical sides). See `brain/design.md`.
4. **Every word goes in both languages**, in `product/lib/words.ts`. Arabic is right to left.
5. **A new screen goes into `brain/map.json`.** `product/tests/map.test.ts` fails until it is there.

## How to run it

You need Node 24 and npm. From `product/`:

```
npm ci                  # the packages, exactly as locked
npm run dev             # http://localhost:3000, with a store at product/.data/inbox.json, made from data/seed.json
npm run lint            # ESLint, with no warning allowed
npm run typecheck       # Next's route types, then tsc
npm test                # the unit tests (node's own test runner)
npm run build           # the production build
npx playwright install chromium    # once: the browser for the journeys
npm run e2e             # the journeys, against the build, on port 3217 (E2E_PORT to change it)
npm run check           # all of the above in order, from lint to e2e
```

From the repository's root:

```
node --test "office/**/*.test.mjs"           # the scan's own tests
node office/scan/scan.mjs --diff origin/test  # scan the lines your branch adds
node office/scan/scan.mjs --text <file>       # scan a text, such as a pull request's words
```

The store is one JSON file. `INBOX_FILE` names it; by default it is `product/.data/inbox.json`. For `npm start` and any hosted run, `SESSION_SECRET` (32 characters or more) signs the made-up sign-in's cookie. A local `npm run dev` makes a random key of its own.

## The made-up sign-in

`/sign-in` offers three made-up people: Maya (a user), Karim (a member) and Lena (an admin). The rules are in `brain/rules.md`.

## The gate

A pull request goes into `test`; `main` is «released». Each pull request must pass these checks, which GitHub requires by name:

| Check | What it runs |
|---|---|
| `lint` | `npm run lint`, and again by the base branch's lint rules when the pull request changes them |
| `types` | `npm run typecheck` |
| `unit` | `npm test`; the base branch's copy of any unit test the pull request changes or removes; the office's tests |
| `journeys` | The build, then `npm run e2e`, and the base branch's copy of any journey the pull request changes or removes |
| `secret-scan` | The base branch's copy of `office/scan/scan.mjs`, over the lines the pull request adds |
| `text-scan` | The same scanner, over the pull request's title and text, each time they change |

A pull request cannot weaken an accepted check and pass by it at the same time: the base's copy runs too. A change that truly needs a check changed is the owner's to agree, apart from the change.

## How a pull request is written

- Use a branch `b/<short-name>`, into `test`. Do not merge it yourself.
- Its text says three things: **what it does**, **how it was tested**, and **what was not seen**.
- Something you did not run or open is «not seen». It is never «done».
