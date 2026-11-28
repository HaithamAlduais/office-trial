// The product's four rules (brain/rules.md). Only the routes under app/api call them; a page never decides a rule
// (eslint.config.mjs stops a page or a part that imports this file). Each rule has a test of its own that asks the
// route directly: tests/rule-<n>-*.test.ts.
import { ROLES, type Person } from "./people.ts";
import type { Feedback } from "./feedback.ts";

/** Rule 1 · Anyone may send feedback: a visitor who is not signed in, a user, a member or an admin. */
export function maySend(who: Person | null): boolean {
  return who === null || ROLES.includes(who.role);
}

/** Rule 2 · Only a member or an admin may list and read feedback. */
export function mayRead(who: Person | null): boolean {
  return who !== null && (who.role === "member" || who.role === "admin");
}

/** Rule 3 · Only an admin may accept or close feedback. */
export function mayDecide(who: Person | null): boolean {
  return who !== null && who.role === "admin";
}

/** Rule 4 · A closed item cannot be accepted. */
export function mayAccept(item: Feedback): boolean {
  return item.state !== "closed";
}
