import { expect, test } from "@playwright/test";
import { openDrawing } from "./drawing.mjs";

const LUCIOLE = "Luciole, system-ui";
const fonts = (page) => page.getByRole("group", { name: "Text font" });
const choose = (page, name) =>
  fonts(page).getByRole("button", { name, exact: true }).click();

async function write(page, canvas, text, x, y) {
  await page.keyboard.press("t");
  await canvas.click({ position: { x, y } });
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
}

// The texts of the saved sheet, with those of its tables.
async function saved(page) {
  await expect(page.locator(".save-status.saved")).toBeVisible();
  return page.evaluate(async () => {
    const { loadStoredLibrary } = await import("/src/storage.ts");
    const { project } = await loadStoredLibrary(null);
    const texts = (object) =>
      object.objects?.flatMap(texts) ?? (object.text ? [object] : []);
    return project.pages[0].json.objects
      .flatMap(texts)
      .map(({ text, fontFamily, width }) => ({ text, fontFamily, width }));
  });
}
const families = async (page) =>
  (await saved(page)).map(({ text, fontFamily }) => [text, fontFamily]);

test.beforeEach(async ({ page }) => {
  await openDrawing(page);
  await page.getByRole("button", { name: /^Show tool settings/ }).click();
});

test("a text takes Luciole, the next ones follow, and the sheet reopens with it", async ({
  page,
}) => {
  const canvas = page.locator("canvas.upper-canvas");
  await expect(fonts(page)).toHaveCount(0);
  await write(page, canvas, "First text", 120, 80);
  await choose(page, "Luciole");
  await expect(
    fonts(page).getByRole("button", { name: "Luciole" }),
  ).toHaveAttribute("aria-pressed", "true");
  await write(page, canvas, "Second text", 120, 160);
  const texts = await saved(page);
  expect(texts.map(({ fontFamily }) => fontFamily)).toEqual([LUCIOLE, LUCIOLE]);

  // Fabric measures a text as it creates it: the font has to be there before.
  await page.evaluate(() => localStorage.removeItem("drawit.font"));
  await page.reload();
  const widths = await page.evaluate(async () => {
    const { textWidths } = await import("/tests/e2e/pdf-browser.mjs");
    const { loadStoredLibrary } = await import("/src/storage.ts");
    const { project } = await loadStoredLibrary(null);
    return textWidths(project.pages[0]);
  });
  widths.forEach((width, index) =>
    expect(width).toBeCloseTo(texts[index].width, 1),
  );
});

test("a table and several objects change font together, and undo brings it back", async ({
  page,
}) => {
  const canvas = page.locator("canvas.upper-canvas");
  await page.keyboard.press("Shift+T");
  await page.getByRole("spinbutton", { name: "Rows" }).press("Enter");
  await page.keyboard.press("c");
  const cell = page.locator(".table-cell-editor");
  await cell.fill("A cell");
  await cell.press("Enter");
  await choose(page, "Luciole");
  await expect.poll(() => families(page)).toEqual([["A cell", LUCIOLE]]);
  await page.keyboard.press("c");
  await expect(cell).toHaveCSS("font-family", LUCIOLE);
  await cell.fill("Another word");
  await cell.press("Enter");
  await write(page, canvas, "Title", 60, 40);

  // The table is in the middle of the sheet.
  await canvas.click({ modifiers: ["Shift"] });
  await choose(page, "Standard");
  await expect
    .poll(() => families(page))
    .toEqual([
      ["Another word", "system-ui"],
      ["Title", "system-ui"],
    ]);
  await page.keyboard.press("Control+z");
  await expect
    .poll(() => families(page))
    .toEqual([
      ["Another word", LUCIOLE],
      ["Title", LUCIOLE],
    ]);
});

test("the PDF and the SVG carry Luciole, and its text can be selected", async ({
  page,
}) => {
  const canvas = page.locator("canvas.upper-canvas");
  await write(page, canvas, "Énergie où ça ?", 120, 80);
  await choose(page, "Luciole");
  await saved(page);
  const { pdf, svg } = await page.evaluate(async () => {
    const { pdfText } = await import("/tests/e2e/pdf-browser.mjs");
    const { loadStoredLibrary } = await import("/src/storage.ts");
    const { createPdf } = await import("/src/documents.ts");
    const { exportSheetImage } = await import("/src/imageExport.ts");
    const { project } = await loadStoredLibrary(null);
    const image = await exportSheetImage(project.pages[0], "svg", {
      scale: 1,
      transparent: false,
      margin: 0,
    });
    return {
      pdf: await pdfText(await createPdf(project.pages, () => {})),
      svg: await image.text(),
    };
  });
  expect(pdf.text).toBe("Énergie où ça ?");
  expect(pdf.fonts).toEqual([expect.stringMatching(/^Luciole-Regular/)]);
  expect(svg).toContain(
    "@font-face { font-family: Luciole; src: url(data:font/ttf;base64,",
  );
});
