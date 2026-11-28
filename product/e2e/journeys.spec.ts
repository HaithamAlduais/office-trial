// The journeys, through the real back end in a real browser (brain/map.json, «journeys»). Each makes its own feedback,
// so they hold in any order and on a store that is not empty.
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

async function signInAs(page: Page, name: "Maya" | "Karim" | "Lena") {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: `Sign in as ${name}` }).click();
  await expect(page.getByTestId("sign-in-status")).toHaveText(`You are signed in as ${name}.`);
  await expect(page.getByTestId("signed-in-as")).toHaveText(`Signed in as ${name}`);
}

/** Feedback sent straight to the route by nobody signed in: its id. */
async function sentByNobody(page: Page, what: string): Promise<string> {
  const sent = await page.request.post("/api/feedback", { data: { what, screen: "item" } });
  expect(sent.status()).toBe(201);
  return ((await sent.json()) as { id: string }).id;
}

test("A user sends feedback and a member sees it", async ({ page }) => {
  const what = `The save button did nothing (${randomUUID()})`;
  await signInAs(page, "Maya");
  await page.goto("/");
  await page.getByLabel("What happened").fill(what);
  await page.getByLabel("On which screen").selectOption("inbox");
  await page.getByLabel("Contact (optional)").fill("made-up@example.com");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeVisible();

  await page.goto("/inbox");
  await expect(page.getByTestId("inbox-refused")).toHaveText("Only members and admins may read feedback.");
  await expect(page.getByRole("link", { name: what })).toHaveCount(0);

  await signInAs(page, "Karim");
  await page.goto("/inbox");
  const link = page.getByRole("link", { name: what });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByTestId("item-what")).toHaveText(what);
  await expect(page.getByTestId("item-state")).toHaveText("New");
  await expect(page.getByText("made-up@example.com")).toBeVisible();
});

test("A member sees no Accept, and the route refuses it", async ({ page }) => {
  const what = `A member reads this (${randomUUID()})`;
  const id = await sentByNobody(page, what);
  await signInAs(page, "Karim");
  await page.goto(`/inbox/${id}`);
  await expect(page.getByTestId("item-what")).toHaveText(what);
  await expect(page.getByTestId("read-only")).toHaveText("You can read this item. Only an admin may accept or close it.");
  await expect(page.getByRole("button", { name: "Accept" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close" })).toHaveCount(0);

  const refused = await page.request.post(`/api/feedback/${id}/accept`, { data: {} });
  expect(refused.status()).toBe(403);
  const closeRefused = await page.request.post(`/api/feedback/${id}/close`, { data: {} });
  expect(closeRefused.status()).toBe(403);
  await page.reload();
  await expect(page.getByTestId("item-state")).toHaveText("New");
});

test("An admin accepts, and the state changes", async ({ page }) => {
  const what = `An admin accepts this (${randomUUID()})`;
  const id = await sentByNobody(page, what);
  await signInAs(page, "Lena");
  await page.goto(`/inbox/${id}`);
  await expect(page.getByTestId("item-state")).toHaveText("New");
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByTestId("item-state")).toHaveText("Accepted");
  await expect(page.getByRole("button", { name: "Accept" })).toHaveCount(0);
  await expect(page.getByText("Accepted by Lena", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("item-state")).toHaveText("Accepted");

  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("item-state")).toHaveText("Closed");
  await expect(page.getByText("This item is closed. A closed item cannot be accepted.")).toBeVisible();
  const refused = await page.request.post(`/api/feedback/${id}/accept`, { data: {} });
  expect(refused.status()).toBe(409);
});

test("The switch turns every screen to Arabic, right to left", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.getByTestId("language-switch").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("أرسل ملاحظة");
  for (const [path, title] of [
    ["/inbox", "الوارد"],
    ["/sign-in", "الدخول"],
    ["/design", "نظام التصميم"],
  ]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
  // what a person wrote keeps its own direction on an Arabic page: English stays left to right, its full stop at its end
  const id = await sentByNobody(page, `Written in English, read on an Arabic page (${randomUUID()}).`);
  await page.request.post("/api/sign-in", { data: { person: "karim" } });
  await page.goto(`/inbox/${id}`);
  await expect(page.getByTestId("item-what")).toHaveAttribute("dir", "auto");
  await page.goto("/inbox");
  await expect(page.locator(`a[href="/inbox/${id}"]`)).toHaveAttribute("dir", "auto");

  await page.goto("/design");
  await expect(page.locator("code", { hasText: "--color-bg" })).toHaveAttribute("dir", "ltr");
  await page.getByTestId("language-switch").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Design system");
});
