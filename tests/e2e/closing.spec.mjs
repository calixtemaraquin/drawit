import { expect, test } from "@playwright/test";
import { downloadDrawing, openDrawing } from "./drawing.mjs";

const objects = async (page) =>
  JSON.parse(await downloadDrawing(page, /^Editable Drawit book/)).pages[0].json
    .objects;

const saved = (page) =>
  expect(page.locator(".save-status.saved")).toBeVisible();

async function stroke(page, y = 400) {
  await page.mouse.move(450, y);
  await page.mouse.down();
  await page.mouse.move(600, y + 30, { steps: 5 });
  await page.mouse.up();
}

test("keeps a stroke drawn just before a reload", async ({ page }) => {
  await openDrawing(page);
  await saved(page);
  await stroke(page);
  await page.reload();
  await openDrawing(page);
  expect(await objects(page)).toHaveLength(1);

  // The recovered stroke is saved for good, then later strokes add to it.
  await saved(page);
  await stroke(page, 500);
  await saved(page);
  await page.reload();
  await openDrawing(page);
  expect(await objects(page)).toHaveLength(2);
});

test("keeps a stroke drawn just before the tab closes", async ({
  page,
  context,
}) => {
  await openDrawing(page);
  await saved(page);
  await stroke(page);
  const closed = page.waitForEvent("close");
  await page.close({ runBeforeUnload: true });
  await closed;
  const next = await context.newPage();
  await openDrawing(next);
  expect(await objects(next)).toHaveLength(1);
});

test("keeps the last stroke beside a photo larger than local storage", async ({
  page,
}) => {
  await openDrawing(page);
  const photo = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1400;
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(1400, 1400);
    for (let i = 0; i < pixels.data.length; i += 65536)
      crypto.getRandomValues(pixels.data.subarray(i, i + 65536));
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = 255;
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  expect(photo.length).toBeGreaterThan(6_000_000);
  await page.getByTestId("import-file").setInputFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: Buffer.from(photo, "base64"),
  });
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await saved(page);
  await page.keyboard.press("b");
  await stroke(page);
  await page.reload();
  await openDrawing(page);
  const [image, line] = await objects(page);
  expect(image.src).toHaveLength(
    photo.length + "data:image/png;base64,".length,
  );
  expect(line.type).toBe("Path");
});

test("keeps the text being typed when the page reloads", async ({ page }) => {
  await openDrawing(page);
  await page.keyboard.press("t");
  await page.mouse.click(500, 400);
  await page.keyboard.type("Theorem");
  await saved(page);
  await page.reload();
  await openDrawing(page);
  const [text] = await objects(page);
  expect(text.text).toBe("Theorem");
});

test("keeps a new sheet that was never saved", async ({ page }) => {
  await openDrawing(page);
  await saved(page);
  await page.keyboard.press("Control+Enter");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await stroke(page);
  await page.reload();
  await openDrawing(page);
  const book = JSON.parse(await downloadDrawing(page, /^Editable Drawit book/));
  expect(book.pages.map((sheet) => sheet.json.objects.length)).toEqual([0, 1]);
  expect(book.activePage).toBe(book.pages[1].id);
});

test("ignores a sheet set aside before a newer save", async ({ page }) => {
  await openDrawing(page);
  await saved(page);
  await stroke(page);
  // Hiding the tab sets the sheet aside, then the normal save goes on and
  // forgets it: read it in the same call.
  const early = await page.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
    return { ...localStorage };
  });
  expect(Object.keys(early).some((key) => key.includes("unsaved"))).toBe(true);
  await saved(page);
  await stroke(page, 500);
  await saved(page);
  await page.goto("/favicon.svg");
  await page.evaluate((values) => {
    for (const key in values) localStorage.setItem(key, values[key]);
  }, early);
  await openDrawing(page);
  expect(await objects(page)).toHaveLength(2);
});
