# The data of «Feedback inbox»

The store is one JSON file (`INBOX_FILE`, by default `product/.data/inbox.json`), made from `product/data/seed.json` the first time. Its rows are held to the schema in `product/lib/schema.ts`: the store refuses to write a row that breaks it, and refuses to read a file that holds one. These notes add the why; the columns themselves come from the schema, and `product/tests/brain-db.test.ts` fails when a note and the schema differ.

## feedback

One row for each piece of feedback, as it was sent, and every change of its state since.

- `id`: a random id given when it is sent; the address of its page, `/inbox/<id>`.
- `what`: what happened, in the sender's own words, as they wrote them (trimmed).
- `screen`: the screen the sender named, one of the product's own screens or «other».
- `contact`: how to answer the sender, if they gave it; otherwise empty.
- `state`: New, Accepted or Closed. It only moves forward: New → Accepted → Closed, or New → Closed. Rule 4 keeps a closed row from being accepted.
- `at`: when it was sent (UTC).
- `by`: who sent it, when they were signed in; empty for a visitor. Rule 1 lets anyone send.
- `history`: every change of state, in order, each a `step`.

## step

One change of a feedback row's state. Only an admin makes one (rule 3), and only through a route.

- `state`: the state it moved to.
- `by`: the admin who moved it.
- `at`: when (UTC).
