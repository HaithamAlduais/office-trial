# The rules of «Feedback inbox»

Four rules. Each one is kept by the back end, in the routes under `product/app/api/`. A page never decides one.

| # | The rule | Its code | Its own test |
|---|---|---|---|
| 1 | Anyone may send feedback. | `maySend` in `product/lib/rules.ts` | `product/tests/rule-1-anyone-may-send.test.ts` |
| 2 | Only a member or an admin may list and read feedback. | `mayRead` | `product/tests/rule-2-members-and-admins-read.test.ts` |
| 3 | Only an admin may accept or close feedback. | `mayDecide` | `product/tests/rule-3-only-an-admin-decides.test.ts` |
| 4 | A closed item cannot be accepted. | `mayAccept` | `product/tests/rule-4-closed-is-never-accepted.test.ts` |

## In plain words

1. **Anyone may send feedback.** That means a visitor who is not signed in, a user, a member or an admin. What they send must say what happened, in 1 to 2000 characters, and name one of the product's screens. A contact is optional, up to 200 characters. It lands as **New**.
2. **Only a member or an admin may list and read feedback.** Nobody signed in is asked to sign in (401). A user is refused (403) and is given no item, not even one by its address.
3. **Only an admin may accept or close feedback.** A member who tries is refused (403) by the route, and the item does not change. The page shows a member no Accept or Close button, but the route is what holds the rule. Each change is written into the item's history, with who made it and when.
4. **A closed item cannot be accepted.** An admin who tries is refused (409), and the item stays **Closed**. Closing is final: nothing moves an item out of Closed.

The states move only this way: New → Accepted, New → Closed, Accepted → Closed. Accepting an item that is already accepted, or closing one that is already closed, changes nothing.

## Where a rule lives

- **The rules are in `product/lib/rules.ts`**, one function each. Only the routes call them.
- **The routes are in `product/app/api/`.** They read who is asking from the signed cookie, call the rule, and only then read or change the store.
- **The store is in `product/lib/store.ts`.** Only a route reads or writes it. A change to one item is made in one step: the rule is asked inside that step, so two presses at the same moment cannot pass it together.
- **Pages and parts** (`product/app/**/page.tsx`, `product/components/`) ask the routes over HTTP and show what the routes answer. An item's answer says what this person may do (`may`), and the page shows its buttons by that answer alone.
- **A check holds this.** The lint (`product/eslint.config.mjs`) stops a page or a part that imports `lib/rules` or `lib/store`.
- **Every change is JSON.** A decision or a sign-out that is not sent as JSON is refused (415), so another site's form cannot make one.

## The made-up sign-in

There are three made-up people: Maya (a user), Karim (a member) and Lena (an admin). Signing in sets a cookie, `<person>.<signature>`, signed with HMAC-SHA256 and marked HttpOnly and SameSite=Lax (and Secure over https). The signing key comes from the environment (`SESSION_SECRET`, at least 32 characters). A local run without a key makes a random one for the life of its process. A production run without a key signs nobody in (503). A cookie with a wrong signature, or one that names anyone else, is nobody.
