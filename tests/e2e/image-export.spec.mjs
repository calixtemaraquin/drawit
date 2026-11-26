import { expect, test } from "@playwright/test";
import {
  confirmPdfPages,
  downloadDrawing,
  openAtActualSize,
  openDrawing,
  pointer,
} from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

const exportsButton = (page) =>
  page.getByRole("button", { name: "Export", exact: true });
const png = "Current sheet as PNG";
const svg = "Current sheet as SVG";

async function options(page, change) {
  await exportsButton(page).click();
  await page.getByText("Image options", { exact: true }).click();
  await change();
  await page.keyboard.press("Escape");
}

function pngInfo(page, buffer, points = []) {
  return page.evaluate(
    async ({ bytes, points }) => {
      const { inspectPng } =
        await import("/tests/e2e/image-export-browser.mjs");
      return inspectPng(bytes, points);
    },
    { bytes: Array.from(buffer), points },
  );
}

function svgInfo(page, buffer) {
  return page.evaluate(async (svg) => {
    const { inspectSvg } = await import("/tests/e2e/image-export-browser.mjs");
    return inspectSvg(svg);
  }, buffer.toString());
}

test("exports valid vector SVG with vector text, table, annotations and a soft eraser mask", async ({
  page,
}) => {
  await openDrawing(page);
  const fixture = await page.evaluate(async () => {
    const { exportFixture } =
      await import("/tests/e2e/image-export-browser.mjs");
    return exportFixture();
  });
  await page.getByTestId("import-file").setInputFiles({
    name: "sample.drawit.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await expect(page.getByText("Book added to this project.")).toBeVisible();
  await expect(page.locator(".sheet-guide")).toHaveCount(2);
  await page.getByRole("button", { name: "Toggle grid" }).click();
  await page.getByRole("button", { name: "Alignment settings" }).click();
  await page.getByLabel("Show rulers").check();
  await page.getByRole("button", { name: "Close alignment settings" }).click();

  const bytes = await downloadDrawing(page, svg);
  const info = await svgInfo(page, bytes);
  expect(info).toMatchObject({
    root: "svg",
    viewBox: "0 0 595 842",
    masks: 1,
    blurs: 1,
  });
  expect(info.text).toEqual(
    expect.arrayContaining(["Vector text & symbols", "Cell A1", "REVIEWED"]),
  );
  expect(info.paths).toBeGreaterThanOrEqual(3);
  expect(info.lines).toBeGreaterThanOrEqual(2);
  expect(info.source).toBeUndefined();
  const comparison = await page.evaluate(
    async ({ bytes, sheet }) => {
      const { compareSvg } =
        await import("/tests/e2e/image-export-browser.mjs");
      return compareSvg(bytes, sheet);
    },
    { bytes: Array.from(bytes), sheet: fixture.pages[0] },
  );
  expect(comparison.mismatch).toBeLessThan(0.015);
  expect(comparison.filled).toEqual([32, 101, 124, 255]);
  expect(comparison.erased).toEqual([255, 255, 255, 255]);
  expect(comparison.guide).toEqual([255, 255, 255, 255]);
  expect(comparison.grid).toEqual([255, 255, 255, 255]);
});

test("sets PNG transparency and resolution, and exports only the cropped selection in both formats", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await options(page, async () => {
    await expect(page.getByLabel("Transparent background")).not.toBeChecked();
    await page.getByLabel("PNG resolution").selectOption("1");
  });
  const white = await pngInfo(page, await downloadDrawing(page, png), [[0, 0]]);
  expect(white).toEqual({
    width: 1600,
    height: 1000,
    pixels: [[255, 255, 255, 255]],
  });
  for (const [x, y] of [
    [90, 80],
    [300, 100],
  ]) {
    await page.keyboard.press("r");
    await pointer(canvas, "pointerdown", x, y);
    await pointer(canvas, "pointermove", x + 120, y + 60);
    await pointer(canvas, "pointerup", x + 120, y + 60);
  }

  await options(page, async () => {
    await page.getByLabel("Transparent background").check();
    await page.getByLabel("Selection margin (px)").fill("10");
  });
  const clear = await pngInfo(page, await downloadDrawing(page, png), [
    [0, 0],
    [300, 110],
  ]);
  expect(clear.pixels.map((rgba) => rgba[3])).toEqual([0, 255]);
  const selectedSvg = await downloadDrawing(page, "Selection as SVG");
  expect(await svgInfo(page, selectedSvg)).toMatchObject({
    viewBox: "290 90 143 83",
    masks: 0,
  });
  expect(selectedSvg.toString().match(/<rect\b/g)).toHaveLength(1);

  await options(page, () =>
    page.getByLabel("PNG resolution").selectOption("3"),
  );
  const selected = await pngInfo(
    page,
    await downloadDrawing(page, "Selection as PNG"),
    [
      [0, 0],
      [31, 60],
    ],
  );
  expect(selected.width).toBe(429);
  expect(selected.height).toBe(249);
  expect(selected.pixels.map((rgba) => rgba[3])).toEqual([0, 255]);
});

test("embeds the PDF background and preserves PNG opacity even if transparency is enabled", async ({
  page,
}) => {
  await openDrawing(page);
  await options(page, () => page.getByLabel("Transparent background").check());
  await page.getByTestId("import-file").setInputFiles({
    name: "reference.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  await expect(page.getByText("Added 1 PDF sheet.")).toBeVisible();
  await options(page, async () => {
    await expect(page.getByLabel("Transparent background")).toBeDisabled();
  });
  const info = await pngInfo(page, await downloadDrawing(page, png), [[0, 0]]);
  expect(info).toEqual({
    width: 920,
    height: 680,
    pixels: [[255, 255, 255, 255]],
  });
  const graphic = await svgInfo(page, await downloadDrawing(page, svg));
  expect(graphic.root).toBe("svg");
  expect(graphic.viewBox).toBe("0 0 460 340");
  expect(graphic.source).toMatch(/^data:image\/jpeg;base64,/);
});

test("explains the PNG memory limit before allocating an oversized export", async ({
  page,
}) => {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "large.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(3)),
  });
  await confirmPdfPages(page);
  await expect(page.getByText("Added 3 PDF sheets.")).toBeVisible();
  await page.getByRole("button", { name: "Next sheet" }).click();
  await page.getByRole("button", { name: "Next sheet" }).click();
  await expect(page.locator(".workspace-caption")).toContainText("large · 3");
  await options(page, () =>
    page.getByLabel("PNG resolution").selectOption("3"),
  );
  await exportsButton(page).click();
  await page.getByRole("button", { name: png, exact: true }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "This PNG exceeds the canvas limit" }),
  ).toContainText("Choose a lower resolution or export a smaller selection.");
});
