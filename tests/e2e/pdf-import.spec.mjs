import { expect, test } from "@playwright/test";
import { downloadDrawing, openDrawing } from "./drawing.mjs";
import { PDFDocument } from "pdf-lib";
import { pdfFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });

async function pickPdf(page, name, count) {
  await page.getByTestId("import-file").setInputFiles({
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(count)),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function bookPages(page) {
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  return book.pages.map((sheet) => sheet.document?.pageNumber ?? null);
}

test("imports only the pages typed in the picker and opens the first one", async ({
  page,
}) => {
  await openDrawing(page);
  const dialog = await pickPdf(page, "course.pdf", 5);
  await expect(dialog.getByText("course.pdf · 5 pages")).toBeVisible();
  await expect(dialog.getByText("No exercise found.")).toBeVisible();
  const pages = dialog.getByRole("checkbox");
  await expect(pages).toHaveCount(5);
  for (const box of await pages.all()) await expect(box).toBeChecked();
  await expect(dialog.locator("#pdf-import-status")).toHaveText(
    "5 of 5 pages selected",
  );
  await expect(
    dialog.locator('.pdf-import-preview[data-loaded="true"]'),
  ).toHaveCount(5);

  const range = dialog.getByLabel("Pages", { exact: true });
  await range.fill("2, 4");
  await expect(dialog.getByLabel("Page 3")).not.toBeChecked();
  await expect(dialog.getByLabel("Page 4")).toBeChecked();
  await range.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Added 2 PDF sheets.")).toBeVisible();
  await expect(page.locator("button.sheet-title")).toContainText("course · 2");
  await expect(button(page, "Sheets 2 / 3")).toBeVisible();
  expect(await bookPages(page)).toEqual([null, 2, 4]);
});

test("opens long PDFs with nothing selected and limits each import to 30 pages", async ({
  page,
}) => {
  await openDrawing(page);
  const dialog = await pickPdf(page, "long.pdf", 40);
  await expect(dialog.getByText("long.pdf · 40 pages")).toBeVisible();
  await expect(dialog.locator("#pdf-import-status")).toHaveText(
    "Choose the pages to import, up to 30 at a time.",
  );
  await expect(button(dialog, "Select all")).toHaveCount(0);
  await expect(button(dialog, "Import 0 pages")).toBeDisabled();

  const range = dialog.getByLabel("Pages", { exact: true });
  await range.fill("1-31");
  await expect(dialog.locator("#pdf-import-status")).toHaveText(
    "Choose up to 30 pages at a time.",
  );
  await expect(button(dialog, "Import 31 pages")).toBeDisabled();
  await range.fill("41");
  await expect(dialog.locator("#pdf-import-status")).toHaveText(
    "This PDF has 40 pages.",
  );
  await button(dialog, "Clear").click();

  await dialog.getByLabel("Page 38").click();
  await dialog.getByLabel("Page 40").click({ modifiers: ["Shift"] });
  await expect(range).toHaveValue("38-40");
  await button(dialog, "Import 3 pages").click();
  await expect(page.getByText("Added 3 PDF sheets.")).toBeVisible();
  await expect(page.locator("button.sheet-title")).toContainText("long · 38");
  expect(await bookPages(page)).toEqual([null, 38, 39, 40]);
});

test("cancelling the picker adds nothing", async ({ page }) => {
  await openDrawing(page);
  const dialog = await pickPdf(page, "draft.pdf", 3);
  await button(dialog, "Cancel").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".sheet-list-item")).toHaveCount(1);
  await page.keyboard.press("Escape");
  const again = await pickPdf(page, "draft.pdf", 3);
  await page.keyboard.press("Escape");
  await expect(again).toHaveCount(0);
  await expect(page.locator(".sheet-list-item")).toHaveCount(1);
});

test("a page without exercises says so and turns a selected area into one", async ({
  page,
}) => {
  await openDrawing(page);
  await page.getByTestId("import-file").setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(1)),
  });
  await expect(
    page.getByText("Added 1 PDF sheet. No exercise found."),
  ).toBeVisible();
  await button(page, "Select an area").click();
  const clip = page.getByRole("dialog", { name: "Clip from PDF" });
  await expect(clip.getByLabel("Source sheet")).toHaveValue(/./);
  const preview = await clip
    .getByRole("img", { name: "PDF preview of notes · 1" })
    .boundingBox();
  await page.mouse.move(preview.x + 20, preview.y + 20);
  await page.mouse.down();
  await page.mouse.move(
    preview.x + preview.width * 0.9,
    preview.y + preview.height * 0.6,
  );
  await page.mouse.up();
  await button(clip, "Insert clip").click();
  await expect(page.getByText("Added 1 exercise sheet.")).toBeVisible();
  await expect(clip).toHaveCount(0);
  await expect(page.locator("button.sheet-title")).toContainText(
    "notes · Exercise",
  );
  // The statement is on a sheet of its own, with room to answer.
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  expect(book.pages).toHaveLength(3);
  expect(book.pages[2].document).toBeUndefined();
  expect(book.pages[2].height).toBe(1600);
  expect(book.pages[2].json.objects).toHaveLength(1);
});

test("a one-page scan offers to read its text before it is imported", async ({
  page,
}) => {
  await openDrawing(page);
  const pdf = await PDFDocument.create();
  pdf.addPage([460, 340]).drawRectangle({ x: 60, y: 60, width: 90, height: 9 });
  await page.getByTestId("import-file").setInputFiles({
    name: "scan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdf.save()),
  });
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await expect(button(dialog, "Read the text (OCR)")).toBeEnabled();
  await button(dialog, "Import 1 page").click();
  await expect(page.getByText("Added 1 PDF sheet.")).toBeVisible();
});
