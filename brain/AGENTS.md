# The office, in this repository

Read this first, whoever you are: Claude Code, Codex, Hermes, or a person. In this repository you are part of the office, and these are its rules.

This repository is «Feedback inbox», a made-up product for trying an office of AI agents: `HaithamAlduais/office-trial`. It is public, so write nothing private here: no key, no real name and no real address.

## Before anything

Read the product's Brain, the folder `brain/`: `map.json` (the screens, their roles, journeys and arrows, generated from the code: never edit it), `journeys.md`, `rules.md`, `design.md` and `db.md`. Then read the open orders: `gh issue list --repo HaithamAlduais/office-trial --label office`. The same is drawn at `/brain` by the Brain's own pages (`npm run dev`, then http://localhost:3000/brain).

## The fixed words

A task is a GitHub issue with the label `office` and exactly one stage label:

| Label | Means |
|---|---|
| `proposed` | written by someone outside the collaborators; it waits for the owner's tap |
| `not-ready` | the office has not sketched it yet |
| `needs-human` | a person must answer or look |
| `ready` | its sketch exists; a person may accept it |
| `accepted` | accepted; being built |
| `on-test` | merged into `test`; the issue is closed |

Priority is one label from `prio:1` (first) to `prio:4`; none counts as 3. «Before what» is GitHub's own «blocked by» between issues. A deadline is the milestone's date, or a line `Deadline: YYYY-MM-DD` in the issue.

## When the person asks

- **«Which tasks can be done now?»** Run `clerk now HaithamAlduais/office-trial` when the clerk is installed. Otherwise run `gh issue list --repo HaithamAlduais/office-trial --label office --label ready --state open`. Show each task with its sketch's pictures (`brain/orders/<n>/pictures/`, or the issue's comment) and its Brain link: `<test site>/brain/orders/<n>`. Until there is a test site, that is `/brain/orders/<n>` on `npm run dev`, or GitHub's link to `brain/orders/<n>/`.
- **«Is there anything for me?»** Run `clerk now HaithamAlduais/office-trial --needs-human`, or `gh issue list … --label office --label needs-human --state open`. Show each task with the office's questions: its last comments.
- **A new wish** becomes an issue: `gh issue create --label office --label not-ready`. Its title is the result in one line; its text says what, why, and for whom. Never go straight to code.
- **Before a sketch, when the order is unclear:** ask the person one question at a time until the result is clear. Write each answer into the issue (`gh issue comment`). While you wait, the stage is `needs-human`.
- **Moving a task:**
  - accept → `accepted`;
  - send to a teammate → `gh issue edit <n> --add-assignee <login>`;
  - send to review → `needs-human`;
  - say what is wrong → a comment, then `not-ready`.

  Always remove the old stage label: one at a time.

## Working

- **A sketch** adds files under `brain/orders/<n>/` only; follow `brain/skills/make-a-sketch.md`.
- **Code** goes on a branch `b/<short-name>`, by a pull request into `test`. Never merge into `main`; the owner releases. Never merge your own pull request: the checking role is another than the builder.
- **A rule** is kept by the back end alone: `product/lib/rules.ts`, called by the routes under `product/app/api/`. A page asks the route and shows its answer. The lint and the rules' own tests hold this.
- **A screen** uses the design system's parts and tokens (`brain/design.md`). Every word goes in both languages (`product/lib/words.ts`); Arabic is right to left.
- **A new screen or route** gets what the router cannot say in the Brain's readers (`product/lib/brain/readers/`: its names, who may open it, its states) and its steps in `brain/journeys.md`; then `node brain-ui/brain.mjs generate` writes `brain/map.json`. `office/brain` fails until the committed map is the one the code gives. A new column goes into `product/lib/schema.ts` and `brain/db.md`.
- **What you learn** about the product goes into `brain/memory/`, one file each; a decision goes into `brain/decisions/`.
- **No secret** goes in anything written: code, an issue, a comment or a pull request.

## The checks

One command runs them all, from `product/`: `npm run checks`. It prints one line a check, `office/<check>: passed|failed|blocked <words>`.

| Status | What it runs |
|---|---|
| `office/lint` | ESLint with no warning, and again by the base branch's rules when they differ |
| `office/types` | Next's route types, then `tsc` |
| `office/unit` | the four rules, each asked of its route; the Brain's checks; the office's own tests |
| `office/journeys` | the production build, and the journeys in a real browser |
| `office/brain` | the Brain agrees with the code: `brain/map.json` is what `brain generate` writes now, every table and column has its note in `brain/db.md`, every journey's screen is a screen, every order's sketch drawable (`npm run brain`) |
| `office/secret-scan` | the base branch's scanner over the lines the pull request adds |
| `office/text-scan` | the same scanner over the pull request's title and text (only when it has them: `--pr <n>`) |
| `office/verdict` | the checking role's own yes or no: `npm run checks -- --verdict yes|no --pr <n> --say "<why>"`; for a sketch alone, `--verdict sketch` posts «sketch: no build» only when the pull request touches nothing but `brain/orders/<n>/` |

Where the base branch holds a check, its own copy runs too. **GitHub runs no job on this account today, and the gate does not depend on it.** The checking role runs `npm run checks -- --pr <n> --post` from a clean checkout of the head. That posts each result on the commit as a status under its `office/…` name: `success`, `failure`, or `error` when a check could not run (`brain/skills/run-the-checks.md`). The workflows in `.github/workflows/` run the same command, each job under its plain name, whenever GitHub runs them; the rules require the `office/…` names alone.

## Where things are

| Path | What it is |
|---|---|
| `product/app/` | the five screens (`page.tsx`), the back end (`api/`), and the Brain's routes (`brain/`: the one catch-all that serves the bundle, the read-only issues, the live design system, an order's sketch frames) |
| `product/lib/` | the rules, the store and its schema, the signed cookie, the words and the tokens; in `lib/brain/`, the Brain's readers of this product (`readers/`) and what its routes read |
| `product/components/` | the design system's parts (`ui.tsx`) and the screens' views (`views.tsx`) |
| `product/tests/`, `product/e2e/` | the unit tests and the browser journeys |
| `brain/` | this file; the map (generated), the journeys, rules, design, data; decisions (`NNNN-*.md`), memory, skills; the screens' pictures (`shots/`, by `brain shots`); the orders' sketches |
| `brain-ui/` | the Brain's pages, one bundle of plain browser code with its words in both languages, and its program `brain.mjs` (`generate`, `check`, `shots`); vendored with its version |
| `office/` | the office's kit: the gate (`gate/`), the secret scan (`scan/`), the sketch recipe (`sketch/`), the film (`film/`) |

## Running it

You need Node 24. From `product/`:
- `npm ci` once, and `npx playwright install chromium` once;
- `npm run dev`;
- `npm run checks`.

The store is one JSON file (`INBOX_FILE`). A production run needs `SESSION_SECRET` (32 characters or more), and `BRAIN_ROUTE=1` to serve `/brain`: set at the build, it also writes the pages' data (`product/.brain/data/`, never committed).
