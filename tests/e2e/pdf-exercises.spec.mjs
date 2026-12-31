import { expect, test } from "@playwright/test";
import { downloadDrawing, openDrawing } from "./drawing.mjs";
import { exerciseFixture, numberedFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });

async function openWorksheet(page) {
  await page.getByTestId("import-file").setInputFiles({
    name: "cours1.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await exerciseFixture()),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await expect(dialog).toBeVisible();
  return dialog;
}

const exercise = (dialog, title) =>
  dialog
    .getByRole("list", { name: "Exercises found in the PDF" })
    .locator("label", { hasText: title });

async function savedBook(page) {
  return JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
}

test("finds the exercises of a worksheet and imports one on a new sheet in three steps", async ({
  page,
}) => {
  await openDrawing(page);
  const dialog = await openWorksheet(page);
  await expect(
    dialog.getByRole("tab", { name: "Exercises 3" }),
  ).toHaveAttribute("aria-selected", "true");
  const list = dialog.getByRole("list", { name: "Exercises found in the PDF" });
  await expect(list.locator(".exercise-title")).toHaveText([
    "Exercice 1 (4 points)",
    "Exercice 2 (6 points)",
    "Exercice 3 (10 points)",
  ]);
  await expect(list.locator(".exercise-pages")).toHaveText([
    "p. 1",
    "p. 1–2",
    "p. 2",
  ]);
  await expect(button(dialog, "Import 0 exercises")).toBeDisabled();
  // Each dialog loads on demand: its buttons must not wait for another one's style.
  const [cancel, submit] = await Promise.all(
    ["Cancel", "Import 0 exercises"].map((name) =>
      button(dialog, name).boundingBox(),
    ),
  );
  expect(submit.x - (cancel.x + cancel.width)).toBeGreaterThanOrEqual(8);

  await exercise(dialog, "Exercice 2").click();
  await expect(
    dialog.getByRole("img", {
      name: "Cropped preview of Exercice 2 (6 points)",
    }),
  ).toBeVisible();
  await expect(dialog.getByLabel("Answer below")).toBeChecked();
  await button(dialog, "Import 1 exercise").click();

  await expect(page.getByText("Added 1 exercise sheet.")).toBeVisible();
  await expect(page.locator("button.sheet-title")).toContainText(
    "cours1 · Exercice 2",
  );
  const book = await savedBook(page);
  expect(book.pages).toHaveLength(2);
  const sheet = book.pages[1];
  expect([sheet.width, sheet.height]).toEqual([1000, 1600]);
  expect(sheet.document).toBeUndefined();
  const [image] = sheet.json.objects;
  expect(sheet.json.objects).toHaveLength(1);
  expect(image.type).toBe("Image");
  expect(image.label).toBe("Exercice 2 (6 points)");
  expect(image.src).toMatch(/^data:image\/png;base64,/);
  // Without the footer between its two pages, "Course 1 | Page 1".
  expect(image.statement).toContain("Line 12");
  expect(image.statement).not.toContain("Page 1");
  // Both parts are stacked: the statement is taller than wide.
  expect(image.height).toBeGreaterThan(image.width * 0.6);
  expect(image.left).toBe(60);
  expect(image.width * image.scaleX).toBeLessThanOrEqual(880.5);
});

test("imports several exercises beside the answer and remembers the layout", async ({
  page,
}) => {
  await openDrawing(page);
  let dialog = await openWorksheet(page);
  await exercise(dialog, "Exercice 1").click();
  await exercise(dialog, "Exercice 3").click();
  await dialog.getByText("Answer beside").click();
  await button(dialog, "Import 2 exercises").click();
  await expect(page.getByText("Added 2 exercise sheets.")).toBeVisible();
  await expect(page.locator("button.sheet-title")).toContainText(
    "cours1 · Exercice 1",
  );
  const book = await savedBook(page);
  expect(book.pages.map((sheet) => [sheet.name, sheet.width])).toEqual([
    ["Sheet 1", 1600],
    ["cours1 · Exercice 1", 1600],
    ["cours1 · Exercice 3", 1600],
  ]);
  const [image] = book.pages[2].json.objects;
  expect(image.left + image.width * image.scaleX).toBeLessThanOrEqual(800);

  dialog = await openWorksheet(page);
  await expect(dialog.getByLabel("Answer beside")).toBeChecked();
  await button(dialog, "Cancel").click();
});

test("inserts an exercise on the current sheet as an undoable image", async ({
  page,
}) => {
  await openDrawing(page);
  const dialog = await openWorksheet(page);
  await dialog.getByText("This sheet").click();
  await exercise(dialog, "Exercice 3").click();
  await dialog
    .locator(".exercise-title", { hasText: "Exercice 3" })
    .press("Enter");
  await expect(page.getByText("Added 1 exercise.")).toBeVisible();
  await expect(page.locator(".sheet-list-item")).toHaveCount(1);
  let book = await savedBook(page);
  expect(book.pages[0].json.objects.map((object) => object.label)).toEqual([
    "Exercice 3 (10 points)",
  ]);
  await page.keyboard.press("Control+z");
  book = await savedBook(page);
  expect(book.pages[0].json.objects).toHaveLength(0);
});

test("the pages tab still imports whole pages, and clip suggests their exercises", async ({
  page,
}) => {
  await openDrawing(page);
  const dialog = await openWorksheet(page);
  await dialog.getByRole("tab", { name: "Pages 2" }).click();
  await expect(dialog.getByLabel("Page 1")).toBeChecked();
  await button(dialog, "Import 2 pages").click();
  await expect(page.getByText("Added 2 PDF sheets.")).toBeVisible();
  await button(page, "Previous sheet").click();
  await expect(button(page, "Sheets 1 / 3")).toBeVisible();

  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Search commands" });
  await search.fill("/clip");
  await search.press("Enter");
  const clip = page.getByRole("dialog", { name: "Clip from PDF" });
  await clip.getByLabel("Source sheet").selectOption({ label: "cours1 · 1" });
  const suggestions = clip.getByRole("group", {
    name: "Exercises on this page",
  });
  await expect(suggestions.getByRole("button")).toHaveText([
    "Exercice 1",
    "Exercice 2",
  ]);
  await expect(
    clip.getByRole("img", { name: "PDF preview of cours1 · 1" }),
  ).toBeVisible();
  await button(suggestions, "Exercice 1").click();
  await button(clip, "Insert clip").click();
  await expect(clip).toHaveCount(0);
  const book = await savedBook(page);
  const { region } = book.pages[0].json.objects[0].pdfClip;
  // From just above the heading to the last line of the exercise.
  expect(region.y).toBeGreaterThan(0.1);
  expect(region.y).toBeLessThan(0.15);
  expect(region.y + region.height).toBeLessThan(0.25);
  expect(region.x).toBeGreaterThan(0.05);
  expect(region.width).toBeLessThan(0.8);
});

test("finds the exercises of a homework that only numbers them", async ({
  page,
}) => {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "homework.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await numberedFixture()),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await expect(dialog.locator(".exercise-title")).toHaveText([
    "1. Solve the equation and check the result.",
    "2. 3x + 2 = 8",
    "3. Sketch the curve on [-2, 4].",
  ]);
  await exercise(dialog, "2. 3x + 2 = 8").click();
  await button(dialog, "Import 1 exercise").click();
  await expect(page.locator("button.sheet-title")).toContainText(
    "homework · 2. 3x + 2 = 8",
  );
  await page.getByRole("tab", { name: "Contents" }).click();
  await expect(page.locator(".outline .side-row")).toHaveCount(1);
});
