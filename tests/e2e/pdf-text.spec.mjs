import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { pdfFixture } from "./pdf-fixture.mjs";
import { confirmPdfPages, openDrawing, pointer } from "./drawing.mjs";

test("extracts and caches text in normal and rotated sheet coordinates", async ({
  page,
}) => {
  await page.goto("/");
  const results = await page.evaluate(
    async (bytes) => {
      const { readSheets } = await import("/tests/e2e/pdf-browser.mjs");
      const { PdfTextCache } = await import("/src/pdfPageText.ts");
      const sheets = await readSheets(bytes);
      const cache = new PdfTextCache();
      try {
        const normal = await cache.get(sheets[0]);
        const rotated = await cache.get(sheets[1]);
        const resized = await cache.get({
          ...sheets[1],
          width: 280,
          height: 390,
        });
        return {
          normal: normal.runs[0],
          rotated: rotated.runs[0],
          cached: resized.content === rotated.content,
          scale: [resized.scaleX, resized.scaleY],
        };
      } finally {
        cache.clear();
      }
    },
    Array.from(await pdfFixture()),
  );
  expect(results.normal).toMatchObject({
    text: "Original page 1",
    x: 62,
    height: 16,
    angle: 0,
  });
  expect(results.normal.y).toBeGreaterThan(83);
  expect(results.normal.y).toBeLessThan(92);
  expect(results.rotated).toMatchObject({
    text: "Original page 2",
    y: 84,
    height: 32,
  });
  expect(results.rotated.x).toBeGreaterThan(438);
  expect(results.rotated.x).toBeLessThan(454);
  expect(results.rotated.angle).toBeCloseTo(Math.PI / 2);
  expect(results.cached).toBe(true);
  expect(results.scale).toEqual([0.5, 0.5]);
});

test("selects PDF text with the mouse and copies it with the keyboard", async ({
  page,
}) => {
  await openPdf(page);
  await page.keyboard.press("s");
  const line = page.getByText("Original page 1", { exact: true });
  await expect(line).toBeAttached();
  const box = await line.boundingBox();
  expect(box).not.toBeNull();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 1, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, y, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(() => page.evaluate(() => getSelection().toString()))
    .toBe("Original page 1");
  await page.evaluate(() => {
    const input = document.createElement("textarea");
    input.id = "clipboard-test";
    document.body.append(input);
  });
  await page.keyboard.press("Control+c");
  await page.locator("#clipboard-test").focus();
  await page.keyboard.press("Control+v");
  await expect(page.locator("#clipboard-test")).toHaveValue("Original page 1");
  await page.locator("#clipboard-test").evaluate((input) => input.remove());
  await page.getByRole("button", { name: "Next sheet" }).click();
  await expect(
    page.getByText("Original page 2", { exact: true }),
  ).toBeAttached();
  const rotated = await page
    .getByText("Original page 2", { exact: true })
    .boundingBox();
  expect(rotated.height).toBeGreaterThan(rotated.width * 3);
  await page.mouse.move(rotated.x + 1, rotated.y + 2);
  await page.mouse.wheel(0, -200);
  await expect
    .poll(
      async () =>
        (await page.getByText("Original page 2", { exact: true }).boundingBox())
          .height,
    )
    .toBeGreaterThan(rotated.height * 1.2);
  await page.keyboard.press("b");
  await expect(page.getByRole("region", { name: "PDF text" })).toHaveCount(0);
});

async function openPdf(page, bytes) {
  const canvas = await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(bytes ?? (await pdfFixture())),
  });
  await confirmPdfPages(page);
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 4" }),
  ).toBeVisible();
  return canvas;
}

test("selects PDF text by touch and clears the selection when a pinch starts", async ({
  page,
}) => {
  await openPdf(page);
  await page.keyboard.press("s");
  const line = page.getByText("Original page 1", { exact: true });
  await expect(line).toBeAttached();
  const box = await line.boundingBox();
  const y = box.height / 2;
  await pointer(line, "pointerdown", 1, y);
  await pointer(line, "pointermove", box.width - 1, y);
  await pointer(line, "pointerup", box.width - 1, y);
  await expect
    .poll(() => page.evaluate(() => getSelection().toString()))
    .toBe("Original page 1");

  const second = { pointerId: 2, isPrimary: false };
  await pointer(line, "pointerdown", 1, y);
  await pointer(line, "pointerdown", 40, y, second);
  await pointer(line, "pointermove", 60, y, second);
  await expect
    .poll(() => page.evaluate(() => getSelection().toString()))
    .toBe("");
  await expect
    .poll(async () => (await line.boundingBox()).width)
    .toBeGreaterThan(box.width * 1.25);
  await pointer(line, "pointerup", 45, y, second);
  await pointer(line, "pointerup", 1, y);
});

test("snaps to each touched line and records the gesture as one edit", async ({
  page,
}) => {
  const canvas = await openPdf(page, await pdfFixture(3, true));
  await page.keyboard.press("s");
  const first = page.getByText("Original page 1", { exact: true });
  const second = page.getByText("Second line", { exact: true });
  await expect(second).toBeAttached();
  const box = await first.boundingBox();
  const next = await second.boundingBox();
  await page.keyboard.press("m");
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(next.x + 20, next.y + next.height / 2);
  await page.mouse.up();
  const undo = page.getByRole("button", { name: "Undo (Ctrl+Z)" });
  await expect(undo).toBeEnabled();
  await page.keyboard.press("Control+z");
  await expect(undo).toBeDisabled();
  await page.keyboard.press("Control+Shift+z");
  await expect(page.getByRole("button", { name: /^Redo/ })).toBeDisabled();

  const mouse = { pointerType: "mouse" };
  await pointer(canvas, "pointerdown", 45, 55, mouse);
  await pointer(canvas, "pointermove", 55, 57, mouse);
  await pointer(canvas, "pointerup", 75, 60, mouse);

  await page.getByRole("button", { name: "Show tool settings" }).click();
  const snap = page.getByRole("checkbox", { name: "Snap to text" });
  await expect(snap).toBeChecked();
  await snap.uncheck();
  await page.getByRole("button", { name: "Hide tool settings" }).click();
  const sheet = await page.locator(".document-boundary").boundingBox();
  const stage = await canvas.boundingBox();
  const x = sheet.x - stage.x + (sheet.width * 70) / 460;
  const y = sheet.y - stage.y + (sheet.height * 94) / 340;
  await pointer(canvas, "pointerdown", x, y, mouse);
  await pointer(canvas, "pointermove", x + 30, y, mouse);
  await pointer(canvas, "pointerup", x + 45, y, mouse);

  const download = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const book = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  const marks = book.pages.find(({ id }) => id === book.activePage).json
    .objects;
  expect(marks.map(({ type }) => type)).toEqual([
    "Rect",
    "Rect",
    "Path",
    "Path",
  ]);
  for (const [index, mark] of marks.slice(0, 2).entries()) {
    expect(mark).toMatchObject({
      label: "PDF text highlight",
      fill: "#ffe14d",
      opacity: 0.3,
    });
    expect(mark.rx).toBeGreaterThan(0);
    expect(mark.left).toBeLessThanOrEqual(62);
    expect(mark.top).toBeLessThan((index === 0 ? 99 : 128) - 10);
    expect(mark.top + mark.height).toBeGreaterThan(index === 0 ? 99 : 128);
    expect(mark.left + mark.width).toBeGreaterThan(index === 0 ? 162 : 139);
    expect(mark.left + mark.width).toBeLessThan(210);
  }
});

test("exports snapped highlights as rounded vector paths with multiply blending", async ({
  page,
}) => {
  await page.goto("/");
  const results = await page.evaluate(
    async (bytes) => {
      const { highlightFixture } = await import("/tests/e2e/pdf-browser.mjs");
      return highlightFixture(bytes);
    },
    Array.from(await pdfFixture()),
  );
  expect(results).toHaveLength(2);
  for (const [index, result] of results.entries()) {
    expect(result.images).toBe(0);
    expect(result.paths).toBeGreaterThanOrEqual(2);
    expect(result.graphics).toContainEqual(["BM", "multiply"]);
    expect(result.graphics).toContainEqual(["ca", 0.3]);
    expect(result.text).toBe(`Original page ${index + 1}`);
    expect(result.mismatch).toBeLessThan(0.003);
  }
});

test("finds matches across a three-page PDF and centers the active match", async ({
  page,
}) => {
  const canvas = await openPdf(page);
  await page.keyboard.press("Control+f");
  const search = page.getByRole("searchbox", { name: "Find in PDF book" });
  await expect(search).toBeFocused();
  await search.fill("ORIGINAL page");
  const marker = page.locator(".pdf-search-highlight");
  async function centered() {
    const box = await canvas.boundingBox();
    if (!(await marker.count())) return Number.POSITIVE_INFINITY;
    const hit = await marker.boundingBox();
    return Math.hypot(
      hit.x + hit.width / 2 - box.x - box.width / 2,
      hit.y + hit.height / 2 - box.y - box.height / 2,
    );
  }

  await expect(page.getByText("1 of 3", { exact: true })).toBeVisible();
  await expect.poll(centered).toBeLessThan(2);
  await search.press("Enter");
  await expect(page.getByText("2 of 3", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sheets 3 / 4" }),
  ).toBeVisible();
  await expect.poll(centered).toBeLessThan(2);
  const rotated = await marker.boundingBox();
  expect(rotated.height).toBeGreaterThan(rotated.width * 3);

  await page.getByRole("button", { name: "Next result" }).click();
  await expect(page.getByText("3 of 3", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sheets 4 / 4" }),
  ).toBeVisible();
  await expect.poll(centered).toBeLessThan(2);
  await search.press("Shift+Enter");
  await expect(page.getByText("2 of 3", { exact: true })).toBeVisible();

  await search.fill("not in the book");
  await expect(page.getByText("No results", { exact: true })).toBeVisible();
  await expect(marker).toHaveCount(0);
  await search.press("Escape");
  await expect(search).toHaveCount(0);
});

test("keeps PDF search within the workspace at 390 pixels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPdf(page);
  await page.getByRole("button", { name: "Find in PDF book (Ctrl+F)" }).click();
  const search = page.getByRole("searchbox");
  await search.fill("Original");
  await expect(page.getByText("1 of 3", { exact: true })).toBeVisible();
  const bounds = await page.getByRole("search").boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
