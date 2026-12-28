import { expect, test } from "@playwright/test";
import { downloadDrawing, openDrawing } from "./drawing.mjs";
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
