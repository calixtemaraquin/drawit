import { expect, test } from "@playwright/test";
import { pdfFixture } from "./pdf-fixture.mjs";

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
