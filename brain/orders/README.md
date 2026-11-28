# Orders

One folder for each order, named by its GitHub issue's number: `brain/orders/<issue>/`. A sketch adds files here only and touches no real screen, so its pull request goes into `test` as soon as its checks are green. Its Brain link is `<test site>/brain/orders/<issue>`.

- `sketch.json`: what the sketch draws.
  - It is a tree of the product's own parts (Card, Badge, Button, Field, PageHeader, Row, Stack, Text, Note) and of its screens' views (InboxList, Item), with made-up data.
  - Each screen of the sketch names its screen and its state (an id of that screen's states in `brain/map.json`), and gives what is there today and the sketch.
  - For a change of words or of a rule it is a note instead: before and after.
  - It is data, not code. `npm run brain` fails on a sketch that cannot be drawn.
- `sketch.md`: the order in words: what changes, for whom, the questions asked and their answers, and the plain checks that must hold.
- `pictures/`: the photographs made by `node office/sketch/sketch.mjs <issue>`, named `<screenId>.<state>.<before|after>.<390|1280>.<lang>.png`. «before» is what the screen draws today, «after» the sketch, at 390×844 and 1280×900.

One version by default. A note that says what is wrong brings a new version (`version` + 1) in the same folder.
