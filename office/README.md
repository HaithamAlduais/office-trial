# The office

This is the small kit that runs the trial's flow: an order comes in, the office makes a sketch, it is accepted, built, checked, and lands in `test` with a film. This folder holds only what is ours. The agents run on Hermes, the orders live in Notion, and the gate is GitHub's.

## What is here today

- **`scan/`: the scan for secrets.** It finds a key, a token or a password by its look, in the lines a change adds or in a text. It says the file and the line and never the value. It is one file, `scan.mjs`, with no package and no import from anywhere, so the gate can run the base branch's own copy of it against a pull request. Its tests are in `scan.test.mjs`.

  ```
  node office/scan/scan.mjs --diff origin/test         # the lines added since the base
  node office/scan/scan.mjs --text pr-title.txt pr.md  # whole files of words
  node --test "office/**/*.test.mjs"                   # its tests
  ```

  It was lifted from the idea and the looks of the Brain's door (its cut of sign-ins and its scan of a diff's added lines), and written again here alone. One change from the door: there, every `NAME=value` at a line's start was a setting. Here it is one only when the name says it holds a secret (KEY, TOKEN, SECRET, PASSWORD…) or the file is a settings file (`.env`, `.ini`, YAML…). That way a plain constant in code, `MAX_RETRIES = 5`, stops nothing. A value with a key's own look is found wherever it stands.

## What will come

Each comes as its own pull request, and only when the trial reaches it.

- **The roles' pages.** One page for each kind of agent: the sketcher, the builder and the checker. Each says what that agent reads, what it may change, what it hands on, and which method fits which kind of order.
- **The fetching program.** A small program with no AI in it. Every minute or two it fetches the orders sent from Notion, refuses a circle or a date that contradicts «this before that» and writes the reason on the order, hands the rest to the office, and writes each result back.
- **The film.** A program that clicks through the test version in a real browser and films every order landed since the last release, one chapter each. The release then names the version that was filmed.

## What stays outside

- **Agents, their queue and their work folders:** Hermes's own board.
- **Orders, goals and the Accept press:** Notion.
- **The gate:** GitHub's rules on `test` and `main`, with the checks of `.github/workflows/`.
- **The product's own map, rules and design:** `brain/`, beside the product, not here.
