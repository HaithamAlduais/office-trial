# The base's own copy of a check runs too

**Decided:** 2026-11-28 (office-trial#1, then made one command in the Brain's pull request).

When a pull request changes or removes a check that the base branch already holds, the base's own copy still runs against the pull request's code. That covers a unit test, a journey, the lint rules, the scanner, and the runner of the checks itself. It is decided by git's object ids, never by files on disk.

**Why:** an agent that builds a change could otherwise weaken the very check that would stop it, in the same pull request. That is the trial's line 7.

**What it costs:** a pull request that truly has to change an accepted check fails by the base's copy until that change is agreed. The Brain's own pull request was the first: it replaced `tests/map.test.ts` with `tests/brain-map.test.ts`, for the map's new shape.
