import { expect, test } from "@playwright/test";
import { confirmPdfPages, goHome, openDrawing, resume } from "./drawing.mjs";
import { exerciseFixture, pdfFixture } from "./pdf-fixture.mjs";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const found = (page) =>
  page.getByRole("dialog", { name: "Command palette" }).locator(".found-text");

async function look(page, words) {
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill(words);
}

async function write(page, text, x, y) {
  await page.keyboard.press("t");
  await page.locator("canvas.upper-canvas").click({ position: { x, y } });
  await page.keyboard.type(text);
  await page.keyboard.press("Escape");
}

const importPdf = async (page, name, bytes) =>
  page.getByTestId("import-file").setInputFiles({
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(await bytes),
  });

test("a word written in another book is found and shown on its sheet", async ({
  page,
}) => {
  await openDrawing(page);
  await write(page, "Théorème de Rolle", 200, 200);
  await page.keyboard.press("Control+Enter");
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  await goHome(page);
  await button(page, "New book").click();
  await page.getByRole("textbox", { name: "Book name" }).fill("Physics");
  await button(page, "Create book").click();
  await expect(page.locator("button.book-title")).toHaveText("Physics");

  await look(page, "theoreme de rolle");
  await expect(found(page)).toHaveCount(1);
  await expect(found(page)).toContainText("Théorème de Rolle");
  await expect(found(page)).toContainText("Untitled book · Sheet 1");
  await page.keyboard.press("Enter");
  await expect(page.locator("button.book-title")).toHaveText("Untitled book");
  await expect(button(page, "Sheets 1 / 2")).toBeVisible();
  // The text itself is selected, ready to be moved or deleted.
  await expect(button(page, "Undo (Ctrl+Z)")).toBeDisabled();
  await page.keyboard.press("Delete");
  await expect(button(page, "Undo (Ctrl+Z)")).toBeEnabled();

  await look(page, "qqqzzz");
  await expect(page.getByText("No matching commands.")).toBeVisible();
});

test("the pages of a PDF are searched too, and their text is read only once", async ({
  page,
}) => {
  await openDrawing(page);
  await importPdf(page, "course.pdf", pdfFixture(2, true));
  await confirmPdfPages(page);
  await expect(button(page, "Sheets 2 / 3")).toBeVisible();
  await goHome(page);
  await look(page, "right column");
  await expect(found(page)).toHaveCount(1);
  await expect(found(page)).toContainText("Right column");
  await page.keyboard.press("Enter");
  await expect(button(page, "Sheets 2 / 3")).toBeVisible();
  // The search bar of the PDF takes over with the word highlighted.
  await expect(
    page.getByRole("searchbox", { name: "Find in PDF book" }),
  ).toHaveValue("Right column");
  await expect(page.getByText("1 of 1")).toBeVisible();

  // The saved text answers even when the file cannot be read any more.
  await goHome(page);
  await page.evaluate(async () => {
    const request = (operation) =>
      new Promise((resolve, reject) => {
        operation.onsuccess = () => resolve(operation.result);
        operation.onerror = () => reject(operation.error);
      });
    const { collectUnusedAssets } = await import("/src/storage.ts");
    if (await collectUnusedAssets()) throw new Error("text removed");
    const db = await request(indexedDB.open("drawit"));
    const store = db.transaction("images", "readwrite").objectStore("images");
    for (const key of await request(store.getAllKeys()))
      if (key.startsWith("application/pdf/") && !key.endsWith("#text"))
        await request(store.put({ bytes: new Uint8Array(4), type: "x" }, key));
    db.close();
  });
  await page.reload();
  await expect(button(page, "New book")).toBeVisible();
  await look(page, "second line");
  await expect(found(page)).toContainText("Second line");
});

test("the statement of an imported exercise can be found", async ({ page }) => {
  await openDrawing(page);
  await importPdf(page, "TD.pdf", exerciseFixture());
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await dialog.locator(".exercise-title", { hasText: "Exercice 1" }).click();
  await button(dialog, "Import 1 exercise").click();
  await expect(page.getByText("Added 1 exercise sheet.")).toBeVisible();
  await goHome(page);
  await look(page, "justify each step");
  await expect(found(page)).toHaveCount(1);
  await expect(found(page)).toContainText("TD · Exercice 1");
  await page.keyboard.press("Escape");
  await resume(page);
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
});
