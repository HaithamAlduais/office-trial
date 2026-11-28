// The film's own parts: its index of journeys, read from Playwright's report.
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { indexFor, journeysOf } from "./film.mjs";

const base = join("C:", "film", "abc");
const report = {
  suites: [
    {
      file: "e2e/journeys.spec.ts",
      specs: [
        { title: "A user sends feedback", file: "e2e/journeys.spec.ts", tests: [{ results: [{ status: "passed", attachments: [{ name: "video", path: join(base, "journeys", "a", "video.webm") }] }] }] },
        { title: "The live site serves no /brain", file: "e2e/journeys.spec.ts", tests: [{ results: [{ status: "passed", attachments: [] }] }] },
      ],
      suites: [{ file: "e2e/brain.spec.ts", specs: [{ title: "A sketch", tests: [{ results: [{ status: "failed", attachments: [{ name: "video", path: join(base, "journeys", "b", "video.webm") }] }] }] }] }],
    },
  ],
};

test("film: each journey, its result and its video, as a path from the film's folder", () => {
  assert.deepEqual(journeysOf(report, base), [
    { file: "e2e/journeys.spec.ts", title: "A user sends feedback", status: "passed", video: "journeys/a/video.webm" },
    { file: "e2e/journeys.spec.ts", title: "The live site serves no /brain", status: "passed", video: null },
    { file: "e2e/brain.spec.ts", title: "A sketch", status: "failed", video: "journeys/b/video.webm" },
  ]);
});

test("film: the index names the commit, each journey, and what did not pass", () => {
  const index = indexFor({ sha: "0123456789abcdef", when: "2026-11-28T10:00:00Z", journeys: journeysOf(report, base) });
  assert.match(index, /^# The film of 0123456/);
  assert.match(index, /\| A user sends feedback \(e2e\/journeys\.spec\.ts\) \| passed \| journeys\/a\/video\.webm \|/);
  assert.match(index, /it opens no page/);
  assert.match(index, /1 of 3 journeys did not pass\./);
});
