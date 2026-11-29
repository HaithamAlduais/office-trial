# Run the checks, and post them

For the checking role: it is never the role that built the change.

1. **Check out the pull request's head into a clean clone,** then run `npm ci` in the app's folder and, once, `npx playwright install chromium`.
2. **From the app's folder, run `npm run checks -- --pr <n> --post`.** It runs the six checks in order:
   - lint and types;
   - unit: the four rules, each asked of its route, the Brain's checks, and the office's own tests;
   - journeys, in a real browser against the production build;
   - secret-scan, over the lines the pull request adds;
   - text-scan, over its title and text.
3. **Where the base branch holds a check, its own copy runs too.** That includes the runner itself, when the pull request changes it.
4. **It posts each result on the head as a commit status** under its own name. It refuses to post from a tree with changes, after checks that changed the tree, or on a head that is not the pull request's.
5. **Read the table it prints.** Then give your verdict in a comment on the pull request: what you ran, what you opened, and what you did not see. A check you did not run is «not run», never «passed».

A red check is never merged over without the owner's own word.
