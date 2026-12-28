import { expect, test } from "@playwright/test";
import { openDrawing } from "./drawing.mjs";

test("a dialog that cannot load leaves the drawing open and says why", async ({
  page,
}) => {
  await page.route("**/src/EquationDialog.tsx*", (route) => route.abort());
  await openDrawing(page);
  await page.keyboard.press("Control+m");
  const missing = page.getByRole("dialog", { name: "Could not open this" });
  await expect(missing).toContainText("Reload the page");
  await page.keyboard.press("Escape");
  await expect(missing).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pencil (B)" })).toBeVisible();
});
