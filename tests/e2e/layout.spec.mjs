import { expect, test } from "@playwright/test";
import { openDrawing } from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const sidebar = (page) =>
  page.getByRole("complementary", { name: "Books and sheets" });
const sheets = (page) => sidebar(page).locator(".sheet-list-item");
const phone = { width: 390, height: 844 };

// What a student sees at once: every visible control, content rows aside.
const controls = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("button, select, input:not([type=file])")]
      .filter(
        (node) =>
          node.checkVisibility({
            checkOpacity: true,
            checkVisibilityCSS: true,
          }) &&
          node.getBoundingClientRect().width > 0 &&
          !node.closest(".tree-books, .sheet-list"),
      )
      .map((node) => node.getAttribute("aria-label") || node.textContent),
  );

test("the sidebar holds the books and the sheets of the open one, folds away and stays folded", async ({
  page,
}) => {
  await openDrawing(page);
  const side = sidebar(page);
  await expect(button(side, "Open book Untitled book")).toBeVisible();
  await expect(sheets(page)).toHaveCount(1);
  await button(side, "New sheet").click();
  await expect(sheets(page)).toHaveCount(2);
  await expect(sheets(page).nth(1)).toHaveAttribute("aria-pressed", "true");
  await sheets(page).first().click();
  await expect(page.locator("button.sheet-title")).toHaveText("Sheet 1");

  const canvas = page.locator(".sheet-surface");
  const narrow = (await canvas.boundingBox()).width;
  await button(side, "Hide sidebar").click();
  await expect(side).toHaveCount(0);
  await expect
    .poll(async () => (await canvas.boundingBox()).width)
    .toBeGreaterThan(narrow + 150);
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await expect(button(page, "Show sidebar")).toBeVisible();
  await expect(side).toHaveCount(0);
  await button(page, "Show sidebar").click();
  await button(side, "Open book Untitled book").click();
  await expect(sheets(page)).toHaveCount(2);
});

test("on a phone the sidebar is a drawer that closes once something is picked", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  const side = sidebar(page);
  await expect(button(page, "Open Untitled book")).toBeVisible();
  await expect(side).toHaveCount(0);
  await button(page, "Open Untitled book").click();
  await button(page, "Show sidebar").click();
  await button(side, "New sheet").click();
  await expect(side).toHaveCount(0);
  await expect(page.locator("button.sheet-title")).toHaveText("Sheet 2");

  // The page count is the short way to the same list.
  await button(page, "Sheets 2 / 2").click();
  await expect(sheets(page).nth(1)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(side).toHaveCount(0);
  await expect(button(page, "Sheets 2 / 2")).toBeFocused();
  await button(page, "Sheets 2 / 2").click();
  await sheets(page).first().click();
  await expect(side).toHaveCount(0);
  await expect(page.locator("button.sheet-title")).toHaveText("Sheet 1");
  // Search and settings open over the page, not over a drawer left behind.
  await button(page, "Show sidebar").click();
  await button(side, "Settings").click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await expect(side).toHaveCount(0);
  await button(page, "Show sidebar").click();
  await side.getByRole("button", { name: "Search, command palette" }).click();
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(side).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
});

test("an empty sheet shows fewer than twenty controls, and the rest is one step away", async ({
  page,
}) => {
  await openDrawing(page);
  const visible = await controls(page);
  expect(visible.length, visible.join(", ")).toBeLessThan(20);

  await button(page, "More options").click();
  const more = page.getByRole("region", { name: "More options" });
  for (const name of [
    "Zoom in",
    "Zoom out",
    "Toggle grid",
    "Alignment settings",
    "Start presentation (P)",
    "Full screen",
    "Help and shortcuts",
  ])
    await expect(more.getByRole("button", { name, exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(more).toHaveCount(0);

  await page.setViewportSize(phone);
  await expect(sidebar(page)).toHaveCount(0);
  const small = await controls(page);
  expect(small.length, small.join(", ")).toBeLessThan(17);
});

test("the dock has six tools, and + brings in the others", async ({ page }) => {
  await openDrawing(page);
  const dock = page.getByRole("toolbar", { name: "Drawing tools" });
  const names = await dock
    .getByRole("button")
    .evaluateAll((items) => items.map((item) => item.ariaLabel));
  expect(names).toEqual([
    "Select (V)",
    "Pencil (B)",
    "Highlighter (M)",
    "Eraser (E)",
    "Shapes",
    "Text (T)",
    "Show tool settings",
    "Insert menu (/)",
  ]);

  await button(dock, "Insert menu (/)").click();
  const menu = page.getByRole("dialog", { name: "Insert" });
  for (const name of [
    "PDF, exercise or image",
    "Table",
    "Equation",
    "Signature",
    "Pan",
    "Eyedropper",
    "Text select",
    "Lined paper",
  ])
    await expect(menu.getByRole("option", { name })).toBeAttached();
  // The menu opens above its button, not over the middle of the sheet.
  const box = await menu.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(
    (await dock.boundingBox()).y + 1,
  );
  await menu.getByRole("option", { name: "Stamp" }).click();
  const stamp = button(dock, "Stamp (D)");
  await expect(stamp).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("b");
  await expect(stamp).toHaveCount(0);
});
