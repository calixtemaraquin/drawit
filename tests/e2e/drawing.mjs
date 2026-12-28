import { readFile } from "node:fs/promises";

// Opens the book edited last, the first one on the home page.
export async function resume(page) {
  await page.locator(".recent-book, .book-pick").first().click();
}

// On a narrow window the sidebar is a drawer to open first.
export async function goHome(page) {
  const home = page
    .locator(".sidebar")
    .getByRole("button", { name: "Home", exact: true });
  if (!(await home.isVisible()))
    await page.getByRole("button", { name: "Show sidebar" }).click();
  await home.click();
  await page.locator(".library-home").waitFor();
}

// Runs an item of the "…" menu; zooming leaves that menu open.
export async function more(page, name) {
  const button = page.getByRole("button", {
    name: "More options",
    exact: true,
  });
  await button.click();
  await page
    .getByRole("region", { name: "More options" })
    .getByRole("button", { name })
    .click();
  if ((await button.getAttribute("aria-expanded")) === "true")
    await button.click();
}

// Takes something from the + menu of the dock.
export async function insert(page, name) {
  await page.getByRole("button", { name: /^Insert menu/ }).click();
  await page
    .getByRole("dialog", { name: "Insert" })
    .getByRole("option", { name })
    .click();
}

export async function openDrawing(page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await resume(page);
  return page.locator("canvas.upper-canvas");
}

export async function openAtActualSize(page) {
  await page.setViewportSize({ width: 2048, height: 1440 });
  const canvas = await openDrawing(page);
  await page.locator(".zoom-value").filter({ hasText: "100 %" }).waitFor();
  const { width, height } = await canvas.boundingBox();
  // A sheet opens at actual size, centred and 32 px from the top.
  const offset = { x: (width - 1600) / 2, y: 32 };
  const mouse = { pointerType: "mouse", button: 1, buttons: 4 };
  await pointer(canvas, "pointerdown", 260 + offset.x, 220 + offset.y, mouse);
  await pointer(canvas, "pointermove", 260, 220, { ...mouse, button: -1 });
  await pointer(canvas, "pointerup", 260, 220, { ...mouse, buttons: 0 });
  return canvas;
}

export function pointer(canvas, type, x, y, options = {}) {
  return canvas.evaluate(
    (element, { type, x, y, options }) => {
      const rect = element.getBoundingClientRect();
      element.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          pointerType: "touch",
          isPrimary: true,
          bubbles: true,
          cancelable: true,
          clientX: rect.left + x,
          clientY: rect.top + y,
          button: type === "pointermove" ? -1 : 0,
          buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
          ...options,
        }),
      );
    },
    { type, x, y, options },
  );
}

export function previewIsBlank(canvas) {
  return canvas.evaluate(async (element) => {
    await new Promise(requestAnimationFrame);
    const ctx = element.getContext("2d");
    return !ctx
      .getImageData(0, 0, element.width, element.height)
      .data.some(Boolean);
  });
}

export async function savedObjects(page) {
  await goHome(page);
  return page.evaluate(async () => {
    const request = (operation) =>
      new Promise((resolve, reject) => {
        operation.onsuccess = () => resolve(operation.result);
        operation.onerror = () => reject(operation.error);
      });
    const db = await request(indexedDB.open("drawit"));
    try {
      const store = db.transaction("projects").objectStore("projects");
      const library = await request(store.get("library"));
      const book = await request(store.get(`project:${library.activeId}`));
      return book.pages.find((sheet) => sheet.id === book.activePage).json
        .objects;
    } finally {
      db.close();
    }
  });
}

export async function downloadDrawing(page, name) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name }).click();
  return readFile(await (await pending).path());
}

export function renderPdfFirstPage(page, buffer) {
  return page.evaluate(async (input) => {
    const { pdfFirstPageImage } = await import("/tests/e2e/pdf-browser.mjs");
    return pdfFirstPageImage(Uint8Array.from(input));
  }, Array.from(buffer));
}

// PDFs with several pages open a page picker before anything is imported.
export async function confirmPdfPages(page, range) {
  const dialog = page.getByRole("dialog", { name: "Import from PDF" });
  await dialog.waitFor();
  if (range !== undefined)
    await dialog.getByLabel("Pages", { exact: true }).fill(range);
  await dialog.getByRole("button", { name: /^Import \d+ pages?$/ }).click();
  await dialog.waitFor({ state: "detached" });
}
