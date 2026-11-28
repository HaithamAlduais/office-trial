// The browser journeys: the built product (`npm run build` first), started here on a port of its own, with a new
// store file and a signing key made for this run alone. Journeys in e2e/, and in e2e-base/ when the gate puts the base
// branch's copies there (.github/workflows/checks.yml).
import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const port = Number(process.env.E2E_PORT || 3217);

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
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start --port ${port} --hostname 127.0.0.1`,
    url: `http://127.0.0.1:${port}/design`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      INBOX_FILE: join(mkdtempSync(join(tmpdir(), "inbox-e2e-")), "inbox.json"),
      SESSION_SECRET: randomBytes(32).toString("hex"),
    },
  },
});
