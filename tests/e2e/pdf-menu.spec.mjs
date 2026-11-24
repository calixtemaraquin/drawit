import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { openDrawing } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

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
  await page.getByRole("button", { name: "Delete this sheet" }).click();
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
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 31" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Previous sheet" }).click();
  await page.getByRole("button", { name: "Sheets 1 / 31" }).click();
  await page.getByRole("button", { name: "Delete this sheet" }).click();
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
    await expect(page.getByRole("textbox", { name: "Book name" })).toHaveValue(
      name,
    );
    await expect(page.getByText("Saved on this device")).toBeVisible({
      timeout: 12000,
    });
    await page.reload();
    await page.getByRole("button", { name: "Resume drawing" }).click();
    await expect(page.getByRole("textbox", { name: "Book name" })).toHaveValue(
      name,
    );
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
