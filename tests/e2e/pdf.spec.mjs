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
