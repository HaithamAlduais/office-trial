# Orders

One folder for each order, named by its GitHub issue's number: `brain/orders/<issue>/`. A sketch adds files here only and touches no real screen, so its pull request goes into the test branch as soon as its checks are green. Its Brain link is `<test site>/brain/orders/<issue>`.

- `sketch.json`: what the sketch draws.
  - For a changed or new screen it is a tree of the product's own design-system parts and of its screens' views (the names the product's `/brain` route knows), with made-up data. For each screen it gives what is there today and the sketch.
  - For a change of words or of a rule it is a note instead: before and after.
  - It is data, not code. A check of the product refuses a sketch that cannot be drawn.
- `sketch.md`: the order in words: what changes, for whom, the questions asked and their answers, and the plain checks that must hold once it is built.
- `pictures/`: the photographs made by `node office/sketch/sketch.mjs <issue>`, named `<screen>-<today|sketch>-<phone|desktop>-<en|ar>.png`.

One version by default. A note that says what is wrong brings a new version (`version` + 1) in the same folder.
