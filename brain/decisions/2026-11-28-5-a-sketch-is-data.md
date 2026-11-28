# A sketch is data, drawn by the product's own parts

**Decided:** 2026-11-28, in the Brain's pull request.

An order's sketch is `brain/orders/<issue>/sketch.json`: a tree of the product's own parts (Card, Badge, Button, Field, PageHeader, Row, Stack, Text, Note) and of its screens' views (InboxList, Item), with made-up data. For each screen it holds what is there today and the sketch. For a change of words or of a rule it is a note instead: before and after.

**Why:**
- The sketch looks exactly as the product would, because the same components draw it.
- It runs no code, so any agent may write one, and a sketch's pull request touches nothing outside `brain/orders/`.
- It needs no build of its own, and a check refuses a sketch that cannot be drawn.

**What it cannot do:** draw a part the product does not have yet. A new kind of part is first added to the design system, then used in a sketch.
