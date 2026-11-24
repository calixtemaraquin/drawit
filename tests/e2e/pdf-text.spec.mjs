import { expect, test } from "@playwright/test";
import { pdfFixture } from "./pdf-fixture.mjs";
import { openDrawing, pointer } from "./drawing.mjs";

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

async function openPdf(page) {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture()),
  });
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 4" }),
  ).toBeVisible();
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
