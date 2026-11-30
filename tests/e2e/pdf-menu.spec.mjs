import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import {
  confirmPdfPages,
  downloadDrawing,
  openDrawing,
  pointer,
} from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

test("opens imported PDF sheets, keeps the current drawing and its text, and returns to it", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await pointer(canvas, "pointerdown", 240, 170);
  await pointer(canvas, "pointermove", 290, 190);
  await pointer(canvas, "pointerup", 330, 210);
  await page.getByRole("button", { name: "Text (T)", exact: true }).click();
  await canvas.click({ position: { x: 250, y: 260 } });
  await page.keyboard.insertText("My notes before import");
  const book = () =>
    downloadDrawing(page, /^Editable Drawit book/).then((bytes) =>
      JSON.parse(bytes),
    );

  await page.getByTestId("import-file").setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(2)),
  });
  await confirmPdfPages(page);
  await expect(page.getByText("Added 2 PDF sheets.")).toBeVisible();
  const caption = page.locator(".workspace-caption");
  await expect(caption).toContainText("notes · 1");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 3" }),
  ).toBeVisible();
  const back = page.getByRole("button", { name: "Back to Sheet 1" });
  await expect(back).toBeVisible();
  await back.click();
  await expect(caption).toContainText("Sheet 1");
  await expect(back).toBeHidden();
  await page.getByRole("button", { name: "Next sheet" }).click();
  await expect(caption).toContainText("notes · 1");
  const after = await book();
  expect(after.pages).toHaveLength(3);
  const [sheet, firstPdfSheet] = after.pages;
  expect(after.activePage).toBe(firstPdfSheet.id);
  expect(firstPdfSheet.document.pageNumber).toBe(1);
  expect(sheet.json.objects).toHaveLength(2);
  expect(sheet.json.objects[1].text).toBe("My notes before import");

  await page.getByRole("button", { name: "Previous sheet" }).click();
  await expect(caption).toContainText("Sheet 1");
  await expect(page.getByText("Saved on this device")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  const reloaded = await book();
  expect(reloaded.activePage).toBe(sheet.id);
  expect(reloaded.pages[0].json.objects).toEqual(sheet.json.objects);
});

test("shows PDF export modes and reopens the portable original", async ({
  page,
}) => {
  await openDrawing(page);
  const exportButton = page.getByRole("button", {
    name: "Export",
    exact: true,
  });
  await exportButton.click();
  await expect(
    page.getByText("Image PDF · All sheets are flattened"),
  ).toBeVisible();
  await exportButton.click();

  const input = page.locator('input[type="file"]');
  await input.setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(2)),
  });
  await confirmPdfPages(page);
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 3" }),
  ).toBeVisible();
  await exportButton.click();
  await expect(
    page.getByText("Mixed PDF · Original pages stay vector"),
  ).toBeVisible();
  await exportButton.click();
  await page.getByRole("button", { name: "Previous sheet" }).click();
  await page.getByRole("button", { name: "Sheets 1 / 3" }).click();
  await page
    .getByRole("button", { name: "Delete this sheet", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sheets 1 / 2" }),
  ).toBeVisible();
  await exportButton.click();
  await expect(
    page.getByText("Vector PDF · Original text and links are preserved"),
  ).toBeVisible();

  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Book as PDF/ }).click();
  const pdf = await PDFDocument.load(
    await readFile(await (await pdfDownload).path()),
  );
  expect(pdf.getPageCount()).toBe(2);

  await exportButton.click();
  const bookDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Editable Drawit book/ }).click();
  const portable = await readFile(await (await bookDownload).path());
  const content = JSON.parse(portable.toString());
  expect(content.pdfSources).toHaveLength(1);
  expect(content.pdfSources[0]).toMatch(/^data:application\/pdf;base64,/);
  expect(
    content.pages.every(
      ({ document }) => document.original.src === "drawit-pdf:0",
    ),
  ).toBe(true);

  await input.setInputFiles({
    name: "fixture.drawit.json",
    mimeType: "application/json",
    buffer: portable,
  });
  await expect(page.getByText("Book added to this project.")).toBeVisible();
  await exportButton.click();
  await expect(page.getByText(/^Vector PDF/)).toBeVisible();
});

test("reimports and reloads a 30-page PDF book in both portable formats", async ({
  page,
}) => {
  test.setTimeout(90000);
  await openDrawing(page);
  const input = page.getByTestId("import-file");
  await input.setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(30)),
  });
  await confirmPdfPages(page);
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 31" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Previous sheet" }).click();
  await page.getByRole("button", { name: "Sheets 1 / 31" }).click();
  await page
    .getByRole("button", { name: "Delete this sheet", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sheets 1 / 30" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = page.waitForEvent("download", { timeout: 12000 });
  await page.getByRole("button", { name: /^Editable Drawit book/ }).click();
  const portable = await readFile(await (await download).path());
  const book = JSON.parse(portable);
  expect(book.pages.map(({ document }) => document.pageNumber)).toEqual(
    Array.from({ length: 30 }, (_, i) => i + 1),
  );
  expect(book.pdfSources).toHaveLength(1);
  expect(
    book.pages.every(
      ({ document }) => document.original.src === "drawit-pdf:0",
    ),
  ).toBe(true);

  async function restore(file, name, mode) {
    await input.setInputFiles({
      name: "fixture.drawit.json",
      mimeType: "application/json",
      buffer: file,
    });
    await expect(page.getByText("Book added to this project.")).toBeVisible({
      timeout: 12000,
    });
    await expect(page.locator("button.book-title")).toHaveText(name);
    await expect(page.getByText("Saved on this device")).toBeVisible({
      timeout: 12000,
    });
    await page.reload();
    await page.getByRole("button", { name: "Resume drawing" }).click();
    await expect(page.locator("button.book-title")).toHaveText(name);
    await page.getByRole("button", { name: "Sheets 1 / 30" }).click();
    const list = page.locator(".sheet-list");
    await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await list.getByText("fixture · 30", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Sheets 30 / 30" }),
    ).toBeVisible();
    const exportMenu = page.getByRole("button", {
      name: "Export",
      exact: true,
    });
    await exportMenu.click();
    await expect(page.getByText(mode)).toBeVisible();
    await exportMenu.click();
  }

  await restore(portable, book.name, /^Vector PDF/);
  await page.keyboard.press("s");
  await expect(
    page.getByText("Original page 30", { exact: true }),
  ).toBeAttached();

  const { pdfSources, ...legacy } = book;
  legacy.name = "Legacy PDF book";
  for (const sheet of legacy.pages) delete sheet.document.original;
  await restore(Buffer.from(JSON.stringify(legacy)), legacy.name, /^Image PDF/);
});
