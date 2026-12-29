import { expect, test } from "@playwright/test";
import { downloadDrawing, more, openDrawing, pointer } from "./drawing.mjs";

async function pixels(page, bytes, points) {
  return page.evaluate(
    async ({ bytes, points }) => {
      const { inspectPng } =
        await import("/tests/e2e/image-export-browser.mjs");
      return (await inspectPng(bytes, points)).pixels;
    },
    { bytes: [...bytes], points },
  );
}

async function replayPixels(page) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("button", { name: "Sheet replay and video" }).click();
  const position = page.getByLabel("Replay position");
  // A key pressed before the sheet is ready is lost, and the picture blank.
  await expect(position).toBeEnabled();
  await position.press("End");
  const image = await page
    .locator(".replay-screen canvas")
    .evaluate((canvas) => canvas.toDataURL());
  await page.keyboard.press("Escape");
  return image;
}

test("keeps the workspace uniformly white at lower zoom in dark mode and preserves PNG and replay", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const canvas = await openDrawing(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await more(page, "Zoom out");
  const stage = page.locator(".sheet-surface");
  const { width, height } = await stage.boundingBox();
  const row = Array.from({ length: Math.floor(width) - 4 }, (_, x) => [
    x + 2,
    Math.floor(height / 5),
  ]);
  const white = [255, 255, 255, 255];
  expect(await pixels(page, await stage.screenshot(), row)).toEqual(
    row.map(() => white),
  );
  await pointer(canvas, "pointerdown", 200, 150);
  await pointer(canvas, "pointermove", 280, 180);
  await pointer(canvas, "pointerup", 350, 195);
  const png = await downloadDrawing(page, "Current sheet as PNG");
  expect(
    await pixels(page, png, [
      [0, 0],
      [1599, 999],
    ]),
  ).toEqual([white, white]);
  const replay = await replayPixels(page);
  await more(page, "Zoom in");
  await more(page, "Toggle grid");
  expect(await downloadDrawing(page, "Current sheet as PNG")).toEqual(png);
  expect(await replayPixels(page)).toBe(replay);
});
