import { expect, test } from "@playwright/test";
import { goHome, openDrawing } from "./drawing.mjs";
import metadata from "../../package.json" with { type: "json" };

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const notice = (page) =>
  page.getByRole("complementary", { name: "What’s new" });
const news = (page) => page.getByRole("dialog", { name: "What’s new" });

// A book that was changed once, as someone who already used Drawit has.
async function used(page) {
  await openDrawing(page);
  await page.keyboard.press("Control+Enter");
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await goHome(page);
}
const version = (page, value) =>
  page.evaluate(
    (value) =>
      value === null
        ? localStorage.removeItem("drawit.version")
        : localStorage.setItem("drawit.version", value),
    value,
  );

test("says nothing on a first visit", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".book-pick").first()).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await used(page);
  await page.reload();
  await expect(page.locator(".book-pick").first()).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test("announces an update once, and Settings keep it at hand", async ({
  page,
}) => {
  await page.goto("/");
  await used(page);
  // Before 0.5, Drawit did not note its version.
  for (const before of [null, "0.4"]) {
    await version(page, before);
    await page.reload();
    await expect(notice(page)).toContainText("Drawit was updated.");
  }
  await button(notice(page), "What’s new").click();
  await expect(news(page).getByRole("listitem")).not.toHaveCount(0);
  await expect(notice(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".book-pick").first()).toBeVisible();
  await expect(notice(page)).toHaveCount(0);

  await button(page, "Settings").click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toContainText(metadata.version);
  await button(settings, "What’s new").click();
  await expect(news(page)).toBeVisible();
  await expect(settings).toHaveCount(0);
});

test("can be ignored, and a small fix is not announced", async ({ page }) => {
  await page.goto("/");
  await used(page);
  await version(page, "0.4");
  await page.reload();
  await button(notice(page), "Ignore").click();
  await expect(notice(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".book-pick").first()).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("drawit.version")),
  ).toBe(metadata.version.replace(/\.\d+$/, ""));
});
