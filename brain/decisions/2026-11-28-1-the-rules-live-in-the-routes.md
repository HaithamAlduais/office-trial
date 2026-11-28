# The rules live in the routes

**Decided:** 2026-11-28, when the product was made (office-trial#1).

The product's four rules are kept by the back end alone. Each is one function in `product/lib/rules.ts`, and only the routes under `product/app/api/` call them. A page asks the route over HTTP and shows what it answers. An item's answer says what this person may do (`may`), and the page shows its buttons by that answer alone.

**Why:** a page that decides a rule can look right while the back end is wrong. The trial's planted fault on day 7 is to be one of these rules, and only a check that asks the route itself can catch it. So each rule has a test of its own that calls its route, and the lint stops a page or a part that imports the rules or the store.
