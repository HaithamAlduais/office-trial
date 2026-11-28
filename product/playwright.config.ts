// The browser journeys: the built product (`npm run build` first), started here on a port of its own, with a new
// store file and a signing key made for this run alone. /brain is served (BRAIN_ROUTE=1, as on the test site) and
// reads a saved copy of made-up issues, so no journey asks GitHub. A second server, the same build with no setting, is
// the live site: it must serve no /brain, though the Brain's data is there beside it (the first server writes it, with
// brain generate --data, just before it starts: a build without the setting holds none). Journeys in e2e/, and in e2e-base/ when the gate puts the base branch's
// copies there (office/gate/checks.mjs).
import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const port = Number(process.env.E2E_PORT || 3217);
const live = port + 1;
const start = (p: number) => `npx next start --port ${p} --hostname 127.0.0.1`;

export default defineConfig({
  testDir: ".",
  testMatch: /(^|[\\/])e2e(-base)?[\\/][^\\/]+\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
    video: process.env.FILM_DIR ? "on" : "off",
  },
  outputDir: process.env.FILM_DIR || "test-results",
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `node ../brain-ui/brain.mjs generate --data && ${start(port)}`,
      url: `http://127.0.0.1:${port}/design`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        INBOX_FILE: join(mkdtempSync(join(tmpdir(), "inbox-e2e-")), "inbox.json"),
        SESSION_SECRET: randomBytes(32).toString("hex"),
        BRAIN_ROUTE: "1",
        BRAIN_ISSUES_FILE: join(process.cwd(), "e2e", "fixtures", "issues.json"),
      },
    },
    {
      command: start(live),
      url: `http://127.0.0.1:${live}/design`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        INBOX_FILE: join(mkdtempSync(join(tmpdir(), "inbox-e2e-live-")), "inbox.json"),
        SESSION_SECRET: randomBytes(32).toString("hex"),
      },
    },
  ],
});
