import { expect, test } from "@playwright/test";
import { insert, openDrawing, savedObjects } from "./drawing.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const texts = (objects) =>
  objects.flatMap(({ text }) => (text === undefined ? [] : [text]));

// Everything a template draws stays on its sheet.
function expectInside(objects, { width, height }) {
  for (const object of objects) {
    expect(object.left).toBeGreaterThanOrEqual(0);
    expect(object.top).toBeGreaterThanOrEqual(0);
    expect(object.left + object.width).toBeLessThanOrEqual(width);
    expect(object.top + object.height).toBeLessThanOrEqual(height);
  }
}

test("an exercise sheet is ready to write on and to tick off", async ({
  page,
}) => {
  await openDrawing(page);
  await insert(page, "Exercise sheet");
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await expect(page.locator("button.sheet-title")).toHaveText("Exercise sheet");
  // The sheet starts there: nothing to undo piece by piece.
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();

  await page.getByRole("tab", { name: "Contents" }).click();
  const outline = page.getByRole("tabpanel", { name: "Contents" });
  await expect(outline.getByRole("checkbox")).toHaveCount(3);
  await outline.getByRole("checkbox", { name: "Exercise 2" }).click();
  await expect(outline.getByText("1 of 3 exercises done")).toBeVisible();

  const objects = await savedObjects(page);
  const checks = objects.filter((item) => item.annotationKind === "check");
  expect(checks.map(({ objects: [, tick] }) => tick.visible)).toEqual([
    false,
    true,
    false,
  ]);
  // The lines stay put; the words are there to be changed.
  for (const { type, locked } of objects)
    expect([type, !!locked]).toEqual([type, type === "Line"]);
  expectInside(objects, { width: 1600, height: 1000 });
});

for (const [name, words] of [
  ["Course notes", ["Key points", "Notes", "Summary"]],
  ["Study sheet", ["Definitions", "Formulas", "Examples", "Mistakes to avoid"]],
])
  test(`${name.toLowerCase()} have a place for each thing`, async ({
    page,
  }) => {
    await openDrawing(page);
    await insert(page, name);
    await expect(button(page, "Sheets 2 / 2")).toBeVisible();
    const objects = await savedObjects(page);
    expect(texts(objects)).toEqual(expect.arrayContaining(words));
    expectInside(objects, { width: 1600, height: 1000 });
  });

test("a week starts on its Monday and fits a phone sheet", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 10));
  await page.setViewportSize({ width: 390, height: 844 });
  await openDrawing(page);
  await insert(page, "Week");
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  const objects = await savedObjects(page);
  const written = texts(objects);
  expect(written).toContain("Week of December 28, 2026");
  expect(written).toContain("Monday 28");
  expect(written).toContain("Sunday 3");
  expect(written).toContain("To do");
  expectInside(objects, { width: 1000, height: 1600 });
});
