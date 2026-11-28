// The Brain's journeys: /brain inside the product, its pages drawn from the real thing, its sketches drawn by the
// product's own parts, and none of it on the live site. The test server reads a saved copy of made-up issues.
import { expect, test, type Page } from "@playwright/test";

const livePort = Number(process.env.E2E_PORT || 3217) + 1;

async function errorsOn(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("The Brain's pages are drawn from the product itself", async ({ page }) => {
  const errors = await errorsOn(page);
  const pages = ["", "map", "designsystem", "db", "rules", "decisions", "orders", "issues", "api", "roles", "skills", "md", "memory"];
  for (const slug of pages) {
    const r = await page.goto(`/brain${slug ? `/${slug}` : ""}`);
    expect(r?.status(), slug).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByTestId("brain-source")).toContainText("Drawn from:");
  }
  expect(errors).toEqual([]);

  await page.goto("/brain/map");
  await expect(page.getByTestId("brain-ok")).toHaveText("The map and the app agree: 5 screens, 7 back-end routes.");
  await page.goto("/brain/db");
  await expect(page.getByTestId("brain-ok")).toHaveText("The notes and the schema agree: 2 tables, 11 columns.");
  await page.goto("/brain/designsystem");
  await expect(page.getByRole("button", { name: "Primary" })).toBeVisible();

  await page.goto("/brain/roles");
  const rows = page.locator("table.brain-table tbody tr");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("Visitor");
  await expect(rows.nth(0).locator("td").nth(1)).toHaveText("yes");
  await expect(rows.nth(0).locator("td").nth(2)).toHaveText("no");
  await expect(rows.nth(2).locator("td").nth(2)).toHaveText("yes");
  await expect(rows.nth(2).locator("td").nth(3)).toHaveText("no");
  await expect(rows.nth(3).locator("td").nth(3)).toHaveText("yes");

  await page.goto("/brain/api");
  await expect(page.getByTestId("brain-card")).toHaveCount(7);
  await page.goto("/brain/md?q=rules%20live");
  await expect(page.getByText(/Lines with «rules live»: [1-9]/)).toBeVisible();
});

test("The map is filtered by role, flow, module and device, and a filter is kept in the address", async ({ page }) => {
  await page.goto("/brain/map?role=visitor");
  await expect(page.getByText("3 of 5 screens")).toBeVisible();
  await expect(page.getByTestId("brain-card")).toHaveCount(3);
  await page.getByRole("link", { name: "Accept or close" }).first().click();
  await expect(page).toHaveURL(/role=visitor/);
  await expect(page).toHaveURL(/flow=decide/);
  await expect(page.getByText("1 of 5 screens")).toBeVisible();
  await page.goto("/brain/map?module=feedback&device=phone");
  await expect(page.getByTestId("brain-card")).toHaveCount(3);
  await page.goto("/brain/map?stage=ready");
  await expect(page.getByTestId("brain-card")).toHaveCount(1);
  await expect(page.getByTestId("brain-card")).toContainText("Inbox");
});

test("The office's tasks: can be done now, needs a human", async ({ page }) => {
  await page.goto("/brain/issues?show=now");
  const rows = page.locator("table.brain-table tbody tr");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("#10");
  await page.goto("/brain/issues?show=human");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("#11");
  await page.goto("/brain");
  await expect(page.getByRole("heading", { name: "Waits for a human" })).toBeVisible();
  await expect(page.getByRole("link", { name: "/brain/orders/10" }).first()).toBeVisible();
});

test("An order's sketch is drawn by the product's own parts, beside what is there today", async ({ page }) => {
  await page.goto("/brain/orders/10");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("#10 The inbox shows how many items are New, Accepted and Closed");
  await page.goto("/brain/sketch/10?screen=0&which=sketch");
  await expect(page.getByTestId("sketch-sketch").locator(".badge")).toHaveCount(3 + 5);
  await expect(page.getByText("New · 3")).toBeVisible();
  await page.goto("/brain/sketch/10?screen=0&which=today");
  await expect(page.getByTestId("sketch-today").locator(".badge")).toHaveCount(5);
  await expect(page.getByText("New · 3")).toHaveCount(0);
  expect((await page.goto("/brain/sketch/10?screen=7"))?.status()).toBe(404);
  expect((await page.goto("/brain/orders/99"))?.status()).toBe(404);
  expect((await page.request.get("/brain/files/../product/.data/inbox.json")).status()).toBe(404);
});

test("The live site serves no /brain", async ({ request }) => {
  const live = `http://127.0.0.1:${livePort}`;
  for (const path of ["/brain", "/brain/map", "/brain/orders/10", "/brain/sketch/10?screen=0", "/brain/files/orders/10/sketch.json"]) {
    expect((await request.get(`${live}${path}`)).status(), path).toBe(404);
  }
  expect((await request.get(`${live}/`)).status()).toBe(200);
});

test("The Brain's written words keep their own direction on an Arabic page, and a note's code is drawn as code", async ({ page }) => {
  await page.goto("/brain/orders/10");
  await page.getByTestId("language-switch").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".md li").first()).toHaveAttribute("dir", "auto");
  await expect(page.locator(".md p").first()).toHaveAttribute("dir", "auto");
  await page.goto("/brain/db");
  await expect(page.locator("table.brain-table td code", { hasText: /^step$/ })).toHaveCount(1);
  await expect(page.getByText("`step`")).toHaveCount(0);
  await page.getByTestId("language-switch").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});
