import { test, expect } from "@playwright/test";
import { pdfFixture } from "./pdf-fixture.mjs";

test("copies PDF pages, keeps links and text, and aligns annotations after rotation", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: "Resume drawing" }),
  ).toBeEnabled();
  const result = await page.evaluate(
    async (bytes) =>
      (await import("/tests/e2e/pdf-browser.mjs")).vectorFixture(bytes),
    Array.from(await pdfFixture()),
  );
  expect(result.count).toBe(3);
  expect(result.url).toBe("https://example.test/source");
  expect(result.target).toBe(1);
  for (const [index, item] of result.info.entries())
    expect(item.text).toContain(`Original page ${index + 1}`);
  for (const item of result.info.slice(0, 2)) {
    expect(item.text).toContain("Vector note");
    expect(item.text).toContain("Cell A1");
    expect(item.text).not.toContain("Greek");
    expect(item.paths).toBeGreaterThanOrEqual(7);
    expect(item.images).toBe(3);
    expect(item.mismatch).toBeLessThan(0.018);
    expect(item.redDice).toBeGreaterThan(0.91);
  }
  expect(result.info[1]).toMatchObject({
    rotation: 90,
    width: 560,
    height: 780,
  });
  expect(result.info[2]).toMatchObject({
    width: 22000,
    height: 12000,
    images: 0,
  });
});

test("places vector annotations on an oversized page", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: "Resume drawing" }),
  ).toBeEnabled();
  const result = await page.evaluate(
    async (bytes) =>
      (await import("/tests/e2e/pdf-browser.mjs")).largeFixture(bytes),
    Array.from(await pdfFixture()),
  );
  expect(result.inside).toEqual([228, 0, 32, 255]);
  expect(result.outside).toEqual([255, 255, 255, 255]);
});

test("keeps legacy PDF sheets and free sheets rasterized in a mixed book", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: "Resume drawing" }),
  ).toBeEnabled();
  const result = await page.evaluate(
    async (bytes) =>
      (await import("/tests/e2e/pdf-browser.mjs")).mixedFixture(bytes),
    Array.from(await pdfFixture(1)),
  );
  expect(result).toEqual([
    { width: 460, height: 340, text: "", images: 1 },
    { width: 460, height: 340, text: "Original page 1", images: 0 },
    { width: 1600, height: 1000, text: "", images: 1 },
  ]);
});

test("exports a 30-page source in order", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: "Resume drawing" }),
  ).toBeEnabled();
  const result = await page.evaluate(
    async (bytes) =>
      (await import("/tests/e2e/pdf-browser.mjs")).manyPages(bytes),
    Array.from(await pdfFixture(30)),
  );
  expect(result).toEqual({
    count: 30,
    first: "Original page 1",
    last: "Original page 30",
  });
});
