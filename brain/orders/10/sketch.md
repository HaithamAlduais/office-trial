# #10 · The inbox shows how many items are New, Accepted and Closed

**The order:** a member who opens the inbox sees at its top how many items are New, how many Accepted and how many Closed, so the work that waits is seen at once.

**Who it is for:** members and admins: the only ones the inbox shows anything to (rule 2).

**What changes:** one line of three badges above the list, each with its state's own colour and word, and its number. Nothing else on the screen moves.

**The plain checks that must hold once it is built:**

1. The numbers are counted from what the route already answers (`GET /api/feedback`). There is no new route and no new rule.
2. A user, or nobody signed in, still sees the refusal or «sign in first», and no numbers.
3. After an admin accepts or closes an item, the inbox counts it in its new state.
4. Arabic and English, at phone and desktop width; the numbers keep their place in each.

**Questions asked:** none. The order is clear as written.

**The sketch:** version 1, drawn by the product's own Badge and inbox list with made-up items: 3 New, 1 Accepted and 1 Closed.
