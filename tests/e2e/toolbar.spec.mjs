import { expect, test } from "@playwright/test";
import { openDrawing } from "./drawing.mjs";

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

test("groups tools on desktop and exposes every tool in a compact mobile rail", async ({
  page,
}) => {
  await openDrawing(page);
  const rail = page.getByRole("toolbar", { name: "Drawing tools" });
  await expect(rail.getByRole("group")).toHaveCount(3);
  await expect(
    rail.getByRole("button", { name: "Highlighter (M)" }).locator("svg"),
  ).toHaveClass(/highlighter/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rail).toHaveAttribute("aria-orientation", "horizontal");
  expect(await rail.locator("button:visible").count()).toBeLessThanOrEqual(10);
  const widths = await rail
    .locator(".tool-button:visible")
    .evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().width),
    );
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(36);
  const box = await rail.boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await rail.getByRole("button", { name: "Shapes and text" }).click();
  await rail.getByRole("button", { name: /Rectangle/ }).click();
  await expect(
    rail.getByRole("button", { name: "Shapes and text" }),
  ).toHaveAccessibleDescription("Rectangle (R)");
  const annotation = rail.getByRole("button", { name: "Annotation tools" });
  await annotation.click();
  await rail.getByRole("button", { name: /^Arrow/ }).click();
  await expect(annotation).toHaveAccessibleDescription("Arrow (A)");
  await rail.getByRole("button", { name: "Reading and tables" }).click();
  await rail.getByRole("button", { name: "Insert table" }).click();
  await expect(
    rail.getByRole("region", { name: "Insert table" }),
  ).toBeVisible();
});
