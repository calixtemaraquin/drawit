import { test, expect } from "@playwright/test";

test("preserves the focused table cell when the page is hidden", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await page.keyboard.press("Shift+T");
  await page.getByRole("spinbutton", { name: "Rows" }).press("Enter");
  await page.keyboard.press("c");
  const cell = page.getByRole("textbox", { name: "Row 1, column 1" });
  await cell.fill("Avant fermeture");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      value: "hidden",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
  });
  await expect(cell).toHaveCount(0);
  await expect(page.locator(".save-status.saved")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  const canvas = page.locator(".upper-canvas");
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.press("c");
  await page.locator(".table-cell-editor").press("Escape");
  const snapshot = await page.evaluate(
    async () =>
      (await (await import("/src/storage.ts")).loadStoredLibrary(null)).project,
  );
  expect(
    snapshot.pages[0].json.objects[0].objects.some(
      (item) => item.text === "Avant fermeture",
    ),
  ).toBe(true);
});
