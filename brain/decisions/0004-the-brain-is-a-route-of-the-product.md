# The Brain is a route of the product, and its pages are drawn from the real thing

**Decided:** 2026-11-28, by the owner: «the brain needs to be a /brain route inside each project, not inside hermes as we froze it».

The product's own app serves `/brain`, with these pages: the front, map, designsystem, db, rules, decisions, orders, issues, api, roles, skills, md and memory. One renderer draws them all, and each page is one small reader. Wherever the product has the real thing, the page is drawn from it:

- the map and the api are checked against the app's own page and route files;
- the data page comes from the schema the store enforces;
- the design system is drawn live by the product's own parts;
- the roles come from asking the rule functions themselves.

Hand-written notes only add the why. Two checks keep pages from drifting: the map against the routes, and the data notes against the schema.

**Where it is served:** on a developer's machine and on the test site. A production build serves `/brain` only when the setting `BRAIN_ROUTE` is `1`, and the live site does not set it. A journey proves the 404.

**Replaced in part by 0006:** the pages are now one bundle of the Brain's, `brain-ui/`, not this product's own renderer; the readers of the real thing stay the product's.
