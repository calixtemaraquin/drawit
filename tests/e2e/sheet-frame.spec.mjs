import { expect, test } from "@playwright/test";
import { downloadDrawing, openDrawing, pointer } from "./drawing.mjs";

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
  await page.getByLabel("Replay position").press("End");
  const image = await page
    .locator(".replay-screen canvas")
    .evaluate((canvas) => canvas.toDataURL());
  await page.keyboard.press("Escape");
  return image;
}

test("keeps the workspace white at lower zoom in dark mode and excludes the sheet frame from PNG and replay", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const canvas = await openDrawing(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Zoom out" }).click();
  const frame = page.locator(".free-sheet-frame");
  const viewport = await canvas.boundingBox();
  const paper = await frame.boundingBox();
  expect(paper.x).toBeGreaterThan(viewport.x + 15);
  expect(paper.y).toBeGreaterThan(viewport.y + 15);
  expect(paper.x + paper.width).toBeLessThan(viewport.x + viewport.width - 15);
  expect(paper.y + paper.height).toBeLessThan(
    viewport.y + viewport.height - 15,
  );
  expect(paper.width / paper.height).toBeCloseTo(1.6);
  const stage = page.locator(".sheet-surface");
  const bounds = await stage.boundingBox();
  const left = Math.round(paper.x - bounds.x);
  const y = Math.round(paper.y - bounds.y + 12);
  const [paperPixel, edge, desk] = await pixels(
    page,
    await stage.screenshot(),
    [
      [left + 8, y],
      [left - 1, y],
      [left - 15, y],
    ],
  );
  expect(paperPixel).toEqual([255, 255, 255, 255]);
  expect(desk).toEqual(paperPixel);
  expect(edge).not.toEqual(paperPixel);
  await pointer(canvas, "pointerdown", left + 35, y + 8);
  await pointer(canvas, "pointermove", left + 120, y + 40);
  await pointer(canvas, "pointerup", left + 195, y + 45);
  const png = await downloadDrawing(page, "Current sheet as PNG");
  expect(
    await pixels(page, png, [
      [0, 0],
      [1599, 999],
    ]),
  ).toEqual([paperPixel, paperPixel]);
  const replay = await replayPixels(page);
  await page.getByRole("button", { name: "Zoom in" }).click();
  expect((await frame.boundingBox()).width / paper.width).toBeCloseTo(1.2);
  await page.getByRole("button", { name: "Toggle grid" }).click();
  expect(await downloadDrawing(page, "Current sheet as PNG")).toEqual(png);
  expect(await replayPixels(page)).toBe(replay);
});
