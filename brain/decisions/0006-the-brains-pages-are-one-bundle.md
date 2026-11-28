# The Brain's pages are one bundle, the same in every product

**Decided:** 2026-11-28, by the planner, confirming the builder's proposal to carry the old Brain app into `/brain`.

`/brain` is drawn by one bundle of plain browser code, `brain-ui/` at the repository's root: `index.html`, `brain.js`, `brain.css`, the pages' words in both languages (`words.json`) and the program `brain.mjs`. It depends on nothing of the product's framework, so every product shows the same pages. The bundle is vendored with its version (`brain-ui/VERSION`); an update is a new copy in a pull request.

- **The product gives four things:** one catch-all route that serves the bundle and the data (`product/app/brain/[[...slug]]/route.ts`), the live design-system route drawn by its own parts (`/brain/designsystem/live`), its readers of the real thing (`product/lib/brain/readers/`, named in `brain/office.json`), and the npm scripts that run the program.
- **The data is generated, not kept.** `brain generate` runs before every build. It writes `brain/map.json`, which is committed, and the pages' data into `product/.brain/data/`, which is not. `brain check` (the check `office/brain`) fails when the committed map is not what the code gives now.
- **The flag is `BRAIN_ROUTE=1`.** Without it, the build writes no data and every `/brain` address answers 404.

The hand-written map is gone: the screens come from the router, the journeys and the meant arrows from `brain/journeys.md`, and what the code cannot say from the readers.
