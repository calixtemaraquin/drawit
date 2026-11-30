import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { confirmPdfPages, openDrawing, pointer } from "./drawing.mjs";
import { pdfFixture } from "./pdf-fixture.mjs";

const names = (page) =>
  page.locator(".sheet-list-item > span:nth-child(2)").allTextContents();
const picker = (page) =>
  page.getByRole("button", { name: /^Sheets \d+ \/ \d+$/ });
const row = (page, label) =>
  page
    .locator(".sheet-row")
    .filter({ has: page.getByText(label, { exact: true }) });

async function importPdf(page) {
  await page.getByTestId("import-file").setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfFixture()),
  });
  await confirmPdfPages(page);
  await expect(picker(page)).toHaveAttribute("aria-label", "Sheets 2 / 4");
}

test("reorders PDF sheets with the mouse and keyboard, undoes once, and persists the export order", async ({
  page,
}) => {
  test.setTimeout(60000);
  await openDrawing(page);
  await importPdf(page);
  await page.getByRole("button", { name: "Previous sheet" }).click();
  await picker(page).click();
  await page
    .getByRole("button", { name: "Delete this sheet", exact: true })
    .click();
  await expect(picker(page)).toHaveAttribute("aria-label", "Sheets 1 / 3");
  await picker(page).click();
  const grip = page.getByRole("button", { name: "Reorder fixture · 3" });
  const from = await grip.boundingBox();
  const to = await row(page, "fixture · 1").boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + 6, { steps: 8 });
  await expect(page.locator(".sheet-insertion")).toBeVisible();
  await page.mouse.up();
  await expect
    .poll(() => names(page))
    .toEqual(["fixture · 3", "fixture · 1", "fixture · 2"]);

  await page
    .getByRole("button", { name: "Reorder fixture · 1" })
    .press("Alt+Shift+ArrowUp");
  const expected = ["fixture · 1", "fixture · 3", "fixture · 2"];
  await expect.poll(() => names(page)).toEqual(expected);
  await page.keyboard.press("Control+z");
  await expect
    .poll(() => names(page))
    .toEqual(["fixture · 3", "fixture · 1", "fixture · 2"]);
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(() => names(page)).toEqual(expected);
  await picker(page).click();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await picker(page).click();
  await expect.poll(() => names(page)).toEqual(expected);
  await picker(page).click();

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Book as PDF/ }).click();
  const bytes = await readFile(await (await download).path());
  const output = await page.evaluate(async (bytes) => {
    const { annotationPDFSummary } = await import("/tests/e2e/pdf-browser.mjs");
    return annotationPDFSummary(bytes);
  }, Array.from(bytes));
  expect(output.map(({ text }) => text)).toEqual([
    "Original page 1",
    "Original page 3",
    "Original page 2",
  ]);
});

test("keeps cached thumbnails for untouched sheets and renders the PDF background", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await importPdf(page);
  await picker(page).click();
  const current = row(page, "fixture · 1").locator("img");
  const untouched = row(page, "fixture · 2").locator("img");
  await expect(current).toBeVisible();
  await expect(untouched).toBeVisible();
  const currentUrl = await current.getAttribute("src");
  const untouchedUrl = await untouched.getAttribute("src");
  const pixels = await current.evaluate(async (image) => {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    return [...ctx.getImageData(0, 0, canvas.width, canvas.height).data].some(
      (value) => value < 180,
    );
  });
  expect(pixels).toBe(true);
  await picker(page).click();
  await page.getByRole("button", { name: "Pencil (B)" }).click();
  const bounds = await page.locator(".document-boundary").boundingBox();
  const area = await canvas.boundingBox();
  const [x, y] = [
    bounds.x - area.x + bounds.width / 2,
    bounds.y - area.y + bounds.height / 2,
  ];
  const mouse = { pointerType: "mouse" };
  await pointer(canvas, "pointerdown", x - 30, y, mouse);
  await pointer(canvas, "pointermove", x, y + 15, mouse);
  await pointer(canvas, "pointerup", x + 30, y - 12, mouse);
  await picker(page).click();
  await expect(current).not.toHaveAttribute("src", currentUrl);
  await expect(current).toBeVisible();
  await expect(untouched).toHaveAttribute("src", untouchedUrl);
});

test("each sheet has independent rename, duplicate and recoverable delete actions", async ({
  page,
}) => {
  await openDrawing(page);
  await importPdf(page);
  await picker(page).click();
  const actions = () =>
    page.getByRole("button", { name: "Actions for fixture · 2" });
  await actions().click();
  await page.getByRole("button", { name: "Rename sheet", exact: true }).click();
  await page.getByRole("textbox", { name: "Rename sheet" }).fill("Review");
  await page.getByRole("button", { name: "Save name" }).click();
  await page
    .getByRole("button", { name: "Actions for Review", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Duplicate sheet", exact: true })
    .click();
  await expect(picker(page)).toHaveAttribute("aria-label", "Sheets 4 / 5");
  await picker(page).click();
  await page
    .getByRole("button", { name: "Actions for Review", exact: true })
    .click();
  await page.getByRole("button", { name: "Delete sheet", exact: true }).click();
  await expect(picker(page)).toHaveAttribute("aria-label", "Sheets 3 / 4");
  await page.keyboard.press("Control+z");
  await expect(picker(page)).toHaveAttribute("aria-label", "Sheets 3 / 5");
  await picker(page).click();
  await expect(row(page, "Review")).toBeVisible();
  await expect(row(page, "Copy of Review")).toBeVisible();
});

test("the trash button above the sheet deletes it, and Ctrl+Z restores it", async ({
  page,
}) => {
  await openDrawing(page);
  await importPdf(page);
  await page
    .getByRole("button", { name: "Delete this sheet (Ctrl+Shift+Backspace)" })
    .click();
  await expect(picker(page)).toHaveAttribute("aria-label", /\/ 3$/);
  await expect(
    page.getByText("Sheet deleted. Press Ctrl+Z to restore it."),
  ).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(picker(page)).toHaveAttribute("aria-label", /\/ 4$/);
});

test("virtualizes a 100-sheet book and reaches the final sheet", async ({
  page,
}) => {
  await openDrawing(page);
  const sheets = Array.from({ length: 100 }, (_, index) => ({
    id: `sheet-${index + 1}`,
    name: `Sheet ${index + 1}`,
    width: 1600,
    height: 1000,
    json: { objects: [] },
  }));
  await page.getByTestId("import-file").setInputFiles({
    name: "100.drawit.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        name: "100 sheets",
        mode: "paper",
        pages: sheets,
        activePage: sheets[0].id,
      }),
    ),
  });
  await expect(picker(page)).toHaveAttribute("aria-label", "Sheets 1 / 100");
  await picker(page).click();
  await expect(row(page, "Sheet 1")).toBeVisible();
  expect(await page.locator(".sheet-row").count()).toBeLessThan(12);
  await page.locator(".sheet-list").evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await expect(row(page, "Sheet 100")).toBeVisible();
  expect(await page.locator(".sheet-row").count()).toBeLessThan(12);
});
