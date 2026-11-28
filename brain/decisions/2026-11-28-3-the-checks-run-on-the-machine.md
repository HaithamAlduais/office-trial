# The checks run on the machine, and their results are posted on the commit

**Decided:** 2026-11-28, by the planner, when GitHub ran no job on this account.

The checks are one command, `npm run checks` (`office/gate/checks.mjs`): lint · types · unit · journeys · brain · secret-scan · text-scan. The checking role runs it from a clean checkout of the pull request's head. With `--post --pr <n>`, it posts each result on that head as a commit status named `office/<check>`, and the checker's own yes or no as `office/verdict`. The workflows in `.github/workflows/` call the same command, so they will work as they are on the day GitHub runs them again.

**Why:** GitHub's own message on every job was «The job was not started because your account is locked due to a billing issue». The owner's other repositories have had the same since 12 November. The gate must not wait on that.

**The names:** GitHub's rules require a check run and a status of the same name together, and the workflows still create failed check runs at start. So the statuses are named `office/…` (the planner's ruling of 2026-11-28) and the workflows' jobs keep their plain names: the rules require only the `office/…` names, and Actions can stay on.
