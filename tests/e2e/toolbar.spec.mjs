import { expect, test } from "@playwright/test";
import { insert, openDrawing } from "./drawing.mjs";

test("Ctrl+B opens and closes the tool settings panel, and the grouped help lists it", async ({
  page,
}) => {
  await openDrawing(page);
  const toggle = page.getByRole("button", { name: /tool settings$/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Control+b");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Control+b");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("?");
  const view = page
    .getByRole("dialog", { name: "Keyboard shortcuts" })
    .getByRole("region", { name: "View" });
  await expect(
    view
      .locator(".shortcut-list > div")
      .filter({ hasText: "Toggle tool settings" })
      .locator("kbd"),
  ).toHaveText(["Ctrl", "B"]);
});

test("the dock fits a phone and keeps the shape in use on its button", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDrawing(page);
  const dock = page.getByRole("toolbar", { name: "Drawing tools" });
  await insert(page, /^Note/);
  const sizes = await dock
    .locator(".tool-button:visible")
    .evaluateAll((items) =>
      items.map((item) => {
        const { width, height } = item.getBoundingClientRect();
        return Math.min(width, height);
      }),
    );
  // Eight buttons, and the tool taken from the + menu while it is in use.
  expect(sizes).toHaveLength(9);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(38);
  const box = await dock.boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  const shapes = dock.getByRole("button", { name: "Shapes" });
  for (const name of ["Rectangle (R)", "Arrow (A)"]) {
    await shapes.click();
    await dock.getByRole("button", { name }).click();
    await expect(shapes).toHaveAccessibleDescription(name);
  }
  await insert(page, "Table");
  await expect(
    page.getByRole("region", { name: "Insert table" }),
  ).toBeInViewport({ ratio: 1 });
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("a button opens the insert menu without a keyboard", async ({
    page,
  }) => {
    await openDrawing(page);
    await page.getByRole("button", { name: "Insert menu (/)" }).tap();
    const menu = page.getByRole("dialog", { name: "Insert" });
    await expect(menu).toBeInViewport({ ratio: 1 });
    // A focused field would bring up the on-screen keyboard over the list.
    const coarse = await page.evaluate(
      () => matchMedia("(pointer: coarse)").matches,
    );
    const search = menu.getByRole("combobox");
    if (coarse) await expect(search).not.toBeFocused();
    await menu.press("ArrowDown");
    await expect(menu.getByRole("option").nth(1)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    await page.getByRole("button", { name: "Insert menu (/)" }).tap();
    await menu.getByRole("option", { name: "Function curve" }).tap();
    await expect(
      page.getByRole("dialog", { name: "Function curve" }),
    ).toBeVisible();
    const widest = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(widest).toBeLessThanOrEqual(390);
  });
});
