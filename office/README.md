# The office

This is the small kit that runs the office's flow. An order comes in as a GitHub issue, the office sketches it, a person accepts it, and it is built, checked, landed in `test` and filmed. This folder holds only what is ours. The agents run on Hermes, the tasks are GitHub issues, and the product's Brain lives in `brain/`.

Each part is one file with no package and no import from the product, so the gate can run the base branch's own copy of it.

## The gate: `gate/checks.mjs`

The checks as one command: lint · types · unit · journeys · brain · secret-scan · text-scan. It prints one line a check, `office/<check>: passed|failed|blocked <words>`.

```
npm run checks                                      # from product/: all of them (text-scan only with words to scan)
npm run checks -- unit lint                         # some of them
npm run checks -- --pr 12 --post                    # the checking role: each result posted on the head as office/<check>
npm run checks -- --verdict yes --pr 12 --say "…"   # the checking role's verdict, posted as office/verdict
npm run checks -- --verdict sketch --pr 12          # «sketch: no build», only for a pull request inside brain/orders/<n>/
```

A status is `success`, `failure`, or `error` for a check that could not run. The workflows' jobs keep their plain names; the rules require the `office/…` names.

Where the base branch holds a check, its own copy runs too: a unit test, a journey, the lint rules, the scanner, and this runner itself when a pull request changes it. That is decided by git's object ids. With `--post`, it refuses a tree with changes and a head that is not the pull request's. The workflows in `.github/workflows/` call the same command.

## The scan for secrets: `scan/scan.mjs`

It finds a key, a token or a password by its look, in the lines a change adds or in a text. It says the file and the line, and never the value.

```
node office/scan/scan.mjs --diff origin/test         # the lines added since the base
node office/scan/scan.mjs --text pr-title.txt pr.md  # whole files of words
```

It was lifted from the idea and the looks of the Brain's door. One change from the door: there, every `NAME=value` at a line's start was a setting. Here it is one only when the name says it holds a secret, or the file is a settings file. A value with a key's own look is found wherever it stands.

## The sketch recipe: `sketch/sketch.mjs`

It photographs an order's sketch (`brain/orders/<issue>/sketch.json`) as the product's own front end draws it, with made-up data:
- at phone and desktop width, in English and Arabic, beside what is there today;
- into `brain/orders/<issue>/pictures/`, named `<screenId>.<state>.<before|after>.<390|1280>.<lang>.png`.

It prints the issue's comment: the Brain link and the pictures. It starts the built product on a free port of its own and ends it.

```
node office/sketch/sketch.mjs 10 [--comment comment.md] [--build]
```

## The film: `film/film.mjs`

Every journey, run in a real browser against the built product and filmed, one video each, with an index that names the commit and each journey's result. GitHub's machines make it after a merge into `test` (`.github/workflows/film.yml`) when they run; the office's machine makes it into `film/<commit>/`.

```
node office/film/film.mjs [--out film] [--build]
```

## Tests

`node --test "office/**/*.test.mjs"` runs them all. The `unit` check runs them too.
