# Make a sketch of an order

For the sketching role, or any chat asked to sketch an order (an issue labelled `office` and `not-ready`).

1. **Read the order, and `brain/`** (the map, the rules, the design). If the order can be read two ways, ask the person one question at a time in the issue, write each answer into the issue, and set `needs-human` while you wait. Sketch only once the result is clear.
2. **Pick its form.**
   - A changed or new screen: `kind: "screens"`. For each screen, give `today` (what the screen draws now, with made-up data) and `sketch` (what it will draw), made of the product's own parts and views. See `brain/orders/README.md`.
   - A change of words or of a rule with nothing new to look at: `kind: "note"`, before and after.
3. **Write `brain/orders/<issue>/sketch.json`** (version 1) and `sketch.md`: the order in words, who it is for, what changes, the plain checks that must hold once it is built, and the questions asked and their answers. Every text in both languages. Made-up data only, which must keep the schema (`/brain/db`).
4. **Check it.** `npm test` refuses a sketch that cannot be drawn. Open `/brain/orders/<issue>` with `npm run dev`.
5. **Photograph it:** `npm run build`, then `node office/sketch/sketch.mjs <issue>` from the repository's root. This writes `brain/orders/<issue>/pictures/` and prints the issue's comment.
6. **Open a pull request into `test`** with these files only. When its checks are green and it is merged, comment on the issue with the printed text (the Brain link and the pictures), and set `ready`.

A note that says what is wrong brings a new version: the same folder, `version` + 1, the pictures made again.
