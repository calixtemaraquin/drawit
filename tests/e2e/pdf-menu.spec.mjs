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
