import { expect, test } from "@playwright/test";
import { confirmPdfPages, downloadDrawing, openDrawing } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });

async function openClip(page) {
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Search commands" });
  await search.fill("/clip");
  await search.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Clip from PDF" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function savedBook(page) {
  const data = await downloadDrawing(page, /^Editable Drawit book/);
  return JSON.parse(data);
}

test("clips a PDF region onto the current sheet, undoes the insert and reopens its source", async ({
  page,
}) => {
  await openDrawing(page);
  await expect(button(page, "Sheets 1 / 1")).toBeEnabled();
  await page.getByTestId("import-file").setInputFiles({
    name: "worksheet.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture(2)),
  });
  await confirmPdfPages(page);
  await expect(page.getByText("Added 2 PDF sheets.")).toBeVisible({
    timeout: 12000,
  });
  await expect(button(page, "Sheets 2 / 3")).toBeEnabled();
  await button(page, "Previous sheet").click();
  await expect(button(page, "Sheets 1 / 3")).toBeEnabled();
  const dialog = await openClip(page);
  await dialog
    .getByLabel("Source sheet")
    .selectOption({ label: "worksheet · 2" });
  const preview = dialog.getByRole("img", {
    name: "PDF preview of worksheet · 2",
  });
  await expect
    .poll(() => preview.evaluate((image) => image.naturalWidth))
    .toBe(920);
  const insert = button(dialog, "Insert clip");
  await expect(insert).toBeDisabled();
  const box = await preview.boundingBox();
  await page.mouse.move(box.x + box.width * 0.52, box.y + box.height * 0.43);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.2);
  await page.mouse.up();
  await insert.click();
  await expect(dialog).toHaveCount(0);
  await expect(button(page, "Sheets 1 / 3")).toBeEnabled();
  const before = await savedBook(page);
  const [image] = before.pages[0].json.objects;
  expect(before.pages[0].json.objects).toHaveLength(1);
  expect(image.src).toMatch(/^data:image\/png;base64,/);
  // Rendered again from the original PDF at 4×, shown at the preview size.
  expect(image.width).toBeGreaterThan(760);
  expect(image.width * image.scaleX).toBeGreaterThan(380);
  expect(image.width * image.scaleX).toBeLessThan(395);
  expect(image.height * image.scaleY).toBeGreaterThan(150);
  expect(image.height * image.scaleY).toBeLessThan(165);
  expect(image.pdfClip.sheetId).toBe(before.pages[2].id);
  expect(image.pdfClip.region.x).toBeCloseTo(0.1, 2);
  expect(image.pdfClip.region.y).toBeCloseTo(0.2, 2);

  await expect(button(page, "Open clip source")).toBeVisible();
  await button(page, "Open clip source").click();
  await expect(button(page, "Sheets 3 / 3")).toBeEnabled();
  await button(page, "Previous sheet").click();
  await expect(button(page, "Sheets 2 / 3")).toBeEnabled();
  await button(page, "Previous sheet").click();
  await expect(button(page, "Sheets 1 / 3")).toBeEnabled();
  await page.keyboard.press("Control+z");
  expect((await savedBook(page)).pages[0].json.objects).toHaveLength(0);
  await page.keyboard.press("Control+Shift+z");
  expect((await savedBook(page)).pages[0].json.objects[0].pdfClip).toEqual(
    image.pdfClip,
  );
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await button(page, "Resume drawing").click();
  expect((await savedBook(page)).pages[0].json.objects[0].pdfClip).toEqual(
    image.pdfClip,
  );
});

test("offers to import a PDF when the book has no source sheets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDrawing(page);
  const dialog = await openClip(page);
  const picker = page.waitForEvent("filechooser");
  await button(dialog, "Import a file").click();
  await picker;
  await expect(dialog).toHaveCount(0);
});
