import { expect, test } from "@playwright/test";
import { openDrawing } from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const menu = (page) => page.getByRole("region", { name: "Export book" });
const openMenu = (page) => button(page, "Export").click();
const shared = (page) => page.evaluate(() => window.shared);

// Stands in for the share window of a phone. "answer" is the error it gives.
async function phone(page, answer, tapped = true) {
  await page.addInitScript(
    ({ answer, tapped }) => {
      window.shared = [];
      const set = (name, value) =>
        Object.defineProperty(navigator, name, { value, configurable: true });
      set("canShare", ({ files }) => files.length > 0);
      set("userActivation", { isActive: tapped, hasBeenActive: true });
      set("share", async ({ files: [file] }) => {
        if (answer) throw new DOMException("", answer);
        const start = await file.slice(0, 5).text();
        window.shared.push([file.name, file.type, start]);
      });
    },
    { answer, tapped },
  );
  await openDrawing(page);
}

test("offers to share only where the device can", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "canShare", { value: undefined }),
  );
  await openDrawing(page);
  await openMenu(page);
  await expect(button(menu(page), "Share")).toHaveCount(0);
});

test("shares any export and remembers the choice of the menu only", async ({
  page,
}) => {
  await phone(page);
  const downloads = [];
  page.on("download", (file) => downloads.push(file.suggestedFilename()));
  await page.locator("button.book-title").click();
  const name = page.getByRole("textbox", { name: "Book name" });
  await name.fill("AC/DC");
  await name.press("Enter");
  await openMenu(page);
  await expect(button(menu(page), "Download")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(menu(page), "Share").click();
  await menu(page).getByRole("button", { name: "Book as PDF" }).click();
  await expect
    .poll(() => shared(page))
    .toEqual([["AC-DC.pdf", "application/pdf", "%PDF-"]]);

  await page.reload();
  await page.locator(".recent-book, .book-pick").first().click();
  await openMenu(page);
  await expect(button(menu(page), "Share")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await menu(page)
    .getByRole("button", { name: "Current sheet as SVG" })
    .click();
  await expect.poll(async () => (await shared(page)).length).toBe(1);
  expect(downloads).toEqual([]);

  // A shortcut says "export": it still makes a file.
  const pending = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  await pending;
  expect(await shared(page)).toHaveLength(1);
});

test("asks for a new tap when the export took too long", async ({ page }) => {
  await phone(page, undefined, false);
  await openMenu(page);
  await button(menu(page), "Share").click();
  await menu(page).getByRole("button", { name: "Book as PDF" }).click();
  const notice = page.locator(".toast");
  await expect(notice).toContainText("Ready to share.");
  expect(await shared(page)).toEqual([]);
  await button(notice, "Share").click();
  await expect.poll(async () => (await shared(page)).length).toBe(1);
});

test("downloads a file the device refuses, and nothing when it is cancelled", async ({
  page,
}) => {
  await phone(page, "NotAllowedError");
  await openMenu(page);
  await button(menu(page), "Share").click();
  const pending = page.waitForEvent("download");
  await menu(page)
    .getByRole("button", { name: /^Editable Drawit book/ })
    .click();
  // Safari writes the space as "_".
  expect((await pending).suggestedFilename()).toMatch(
    /^Untitled[ _]book\.drawit\.json$/,
  );
  await expect(page.locator(".toast")).toContainText(
    "This device cannot share this file. It was downloaded instead.",
  );

  await page.evaluate(() =>
    Object.defineProperty(navigator, "share", {
      value: async () => {
        window.shared.push("asked");
        throw new DOMException("", "AbortError");
      },
    }),
  );
  let again = false;
  page.on("download", () => (again = true));
  await openMenu(page);
  await menu(page)
    .getByRole("button", { name: /^Editable Drawit book/ })
    .click();
  await expect.poll(() => shared(page)).toEqual(["asked"]);
  await page.waitForTimeout(300);
  expect(again).toBe(false);
});
