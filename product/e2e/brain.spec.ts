// The Brain's journeys: /brain inside the product, drawn by the Brain's one bundle (brain-ui/) from the data that brain
// generate wrote and from the product's own pages, and none of it on the live site. The test server reads a saved copy
// of made-up issues (e2e/fixtures/issues.json), in which #10 is ready and has a sketch.
import { expect, test, type Page } from "@playwright/test";

const livePort = Number(process.env.E2E_PORT || 3217) + 1;

/** The Brain's own errors on a page: a product page framed live may log its own refusals, which are the product's. */
function errorsOn(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && /\/brain\//.test(m.location().url) && errors.push(m.text()));
  return errors;
}
const ready = (page: Page) => expect(page.locator("#main")).not.toHaveAttribute("aria-busy", "true");

test("Every page of the Brain answers, with one title, no error, and no sideways scroll on a phone", async ({ page }) => {
  const errors = errorsOn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const slug of ["", "map", "screens", "screens/inbox", "orders", "orders/10", "issues", "designsystem", "designsystem/button", "db", "db/feedback", "api", "roles", "rules", "structure", "structure/feedback", "decisions", "decisions/0006", "journeys", "journeys/1.1", "checks", "skills", "md", "memory", "goals", "test-site", "version", "more"]) {
    for (const lang of ["en", "ar"]) {
      const r = await page.goto(`/brain${slug ? `/${slug}` : ""}?lang=${lang}`);
      expect(r?.status(), slug).toBe(200);
      await ready(page);
      await expect(page.locator("h1"), slug).toHaveCount(1);
      await expect(page.locator("#main"), slug).not.toContainText(/Not found|غير موجود|Could not read|تعذّرت/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${slug} ${lang}`).toBeLessThanOrEqual(0);
    }
  }
  expect(errors).toEqual([]);
  await page.goto("/brain/no-such-page?lang=en");
  await expect(page.locator("h1")).toHaveText("Not found");
});

test("The front shows what waits for a person; Accept shows the sentence to say to a chat", async ({ page }) => {
  await page.goto("/brain");
  await ready(page);
  const waiting = page.locator(".row.need");
  await expect(waiting).toHaveCount(3);
  const ten = waiting.filter({ hasText: "#10" });
  await expect(ten.locator("img.pic")).toHaveAttribute("src", /\/brain\/files\/orders\/10\/pictures\/inbox\.list\.after\.1280\.en\.png$/);
  await ten.getByRole("button", { name: "Accept" }).click();
  await expect(ten.locator(".sentence")).toHaveText("accept #10");
  await ten.getByRole("button", { name: "Send to chat" }).click();
  await expect(ten.locator(".sentence")).toHaveText("change the sketch of #10: …");
  await expect(page.getByRole("link", { name: "7 of 7 features have a test" })).toBeVisible();
});

test("The map: lanes by role, filters kept in the address, a flow with only its own arrows", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/brain/map");
  await ready(page);
  const frames = page.locator(".frame[data-path]");
  await expect(frames).toHaveCount(5);
  await expect(page.locator(".lane:not(.sk)")).toHaveText([/Member\s+2 screens/, /Public\s+3 screens/]);
  await expect(page.locator(".frame.start")).toHaveAttribute("data-id", "home");
  // the frames nearest the middle run the product's own page live, but only at a zoom of 0.22 or more
  await expect(page.locator(".frame.live")).toHaveCount(5);
  await expect(page.locator('.frame[data-id="home"] iframe')).toHaveAttribute("src", "/");
  for (let i = 0; i < 16; i++) await page.getByRole("button", { name: "Zoom out" }).click();
  await expect(page.locator(".frame.live")).toHaveCount(0);
  await page.getByRole("button", { name: "Fit" }).click();
  await expect(page.locator(".frame.live")).toHaveCount(5);
  await page.getByRole("button", { name: "Sign-in", exact: true }).click();
  await expect(page).toHaveURL(/\/brain\/map\?module=account$/);
  await expect(frames).toHaveCount(1);
  await page.goto("/brain/map?flow=1.2");
  await ready(page);
  await expect(frames).toHaveCount(2);
  await expect(page.locator(".arrow")).toHaveCount(1);
  await expect(page.locator(".arrow text")).toHaveText("1 · «Sign in as Karim»");
  // a filter is in the address alone: the same address draws the same map. An admin's lane holds every screen an admin
  // may open: the feedback module's two for members and admins, and its public one
  await page.goto("/brain/map?role=admin&module=feedback");
  await ready(page);
  await expect(page.locator(".lane:not(.sk)")).toHaveText([/Admin\s+3 screens/]);
  // in Arabic the lanes are laid from the right: the first lane is the one furthest to the right
  await page.goto("/brain/map?lang=ar");
  await ready(page);
  const [first, second] = await page.locator(".lane:not(.sk)").evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect().left));
  expect(first).toBeGreaterThan(second);
});

test("A screen waiting on a sketch wears its badge; the badge opens the sketch's sheet, and Esc closes it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/brain/map");
  await ready(page);
  await expect(page.locator(".frame.marked")).toHaveAttribute("data-id", "inbox");
  await page.locator('.frame[data-id="inbox"] .badge').click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("#10");
  await sheet.getByRole("button", { name: "Accept" }).click();
  await expect(sheet.locator(".sentence")).toHaveText("accept #10");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("A screen's page: its layers and its tabs, every choice kept in the address", async ({ page }) => {
  await page.goto("/brain/screens/inbox");
  await ready(page);
  await expect(page.locator(".shotwrap img")).toHaveAttribute("src", "/brain/files/shots/inbox.member.1280.en.png");
  await page.getByRole("button", { name: /^Journeys/ }).click();
  await expect(page).toHaveURL(/tab=journeys/);
  await expect(page.locator(".tabbody .row")).toHaveCount(3);
  await page.getByRole("button", { name: "Admin" }).click();
  await expect(page).toHaveURL(/role=admin/);
  await expect(page.locator(".shotwrap img")).toHaveAttribute("src", "/brain/files/shots/inbox.admin.1280.en.png");
  await page.getByRole("button", { name: "Proposed · #10" }).click();
  await expect(page).toHaveURL(/layer=p10/);
  await expect(page.locator(".pair img")).toHaveCount(2);
  for (const img of await page.locator(".pair img").all()) expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test("Arabic is right to left and dark stays dark: the words come from the bundle's words, both kept", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/brain?lang=ar");
  await ready(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("h1")).toHaveText("الرئيسية");
  await expect(page.locator("#tabs")).toContainText("الخريطة");
  // the language is kept in the browser, and rides along in every link
  await page.goto("/brain/map");
  await ready(page);
  await expect(page.locator("h1")).toHaveText("الخريطة");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page).toHaveURL(/lang=en/);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  // the theme cycles auto → light → dark, and is applied before the first paint on the next page
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/brain/roles");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(14, 20, 17)");
});

test("The design system: each part drawn live by the product's own code, the tokens read from its root style", async ({ page }) => {
  await page.goto("/brain/designsystem");
  await ready(page);
  await expect(page.locator(".ktile")).toHaveCount(5);
  await expect(page.locator(".swatch code").filter({ hasText: /^--color-accent$/ })).toHaveCount(1);
  const button = page.frameLocator('.ktile iframe[title="button"]');
  await expect(button.locator('[data-kit-part="button"] button').first()).toBeVisible();
  await expect(button.locator("[data-kit-part]")).toHaveCount(1);
  await page.goto("/brain/designsystem/live?part=badge&lang=ar");
  await expect(page.locator("[data-brain-live]")).toHaveAttribute("dir", "rtl");
  await expect(page.locator('[data-kit-part="badge"]')).toContainText("جديدة");
});

test("The bundle serves its own files and the pictures, and nothing beside them", async ({ request }) => {
  for (const [path, status] of [
    ["/brain/ui/brain.js", 200],
    ["/brain/ui/words.json", 200],
    ["/brain/data/map.json", 200],
    ["/brain/files/shots/home.public.390.en.png", 200],
    ["/brain/files/orders/10/pictures/inbox.list.after.390.ar.png", 200],
    ["/brain/ui/brain.mjs", 404],
    ["/brain/ui/index.html", 404],
    ["/brain/data/..%2F..%2Fpackage.json", 404],
    ["/brain/files/..%2F..%2Fpackage.json", 404],
    ["/brain/files/orders/10/sketch.json", 404],
  ] as const) {
    const r = await request.get(path);
    expect(r.status(), path).toBe(status);
  }
  const v = await (await request.get("/brain/version.json")).json();
  expect(v.sha).toMatch(/^[0-9a-f]{40}$/);
  const same = await (await request.get("/brain/version", { headers: { accept: "application/json" } })).json();
  expect(same.sha).toBe(v.sha);
});

test("The live site serves no /brain: the pages, the data, the bundle, the live parts and the issues answer 404", async ({ request }) => {
  for (const path of ["/brain", "/brain/map", "/brain/version.json", "/brain/data/map.json", "/brain/ui/brain.js", "/brain/files/shots/home.public.390.en.png", "/brain/designsystem/live", "/brain/api/issues", "/brain/sketch/10?screen=0&which=sketch"]) {
    const r = await request.get(`http://127.0.0.1:${livePort}${path}`);
    expect(r.status(), path).toBe(404);
  }
});
