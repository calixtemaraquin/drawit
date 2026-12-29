import { expect, test } from "@playwright/test";
import {
  insert,
  openDrawing,
  pointer,
  resume,
  savedObjects,
} from "./drawing.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const box = (locator) => locator.boundingBox();

async function enlarge(page, size = "150 %") {
  await button(page, "Settings").click();
  await page.getByLabel("Interface size").selectOption(size);
  await page.keyboard.press("Escape");
}

test("the interface grows, the sheet stays sharp under the pen, and the size is remembered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const canvas = await openDrawing(page);
  const undo = page.getByRole("button", { name: /^Undo/ });
  const before = await box(undo);
  await enlarge(page);
  await expect
    .poll(async () => (await box(undo)).height / before.height)
    .toBeCloseTo(1.5);
  const app = await box(page.locator(".app"));
  expect([app.width, app.height]).toEqual([1440, 900]);

  // On the sheet, a pixel is still a pixel.
  const sheet = await box(canvas);
  expect(await canvas.evaluate(({ width, height }) => [width, height])).toEqual(
    [Math.round(sheet.width), Math.round(sheet.height)],
  );
  await expect(page.locator(".zoom-value")).toHaveText("100 %");
  await page.keyboard.press("r");
  await page.mouse.move(sheet.x + 300, sheet.y + 150);
  await page.mouse.down();
  await page.mouse.move(sheet.x + 500, sheet.y + 250, { steps: 6 });
  await page.mouse.up();
  // What a selection can do comes right below it.
  const place = await box(page.getByRole("toolbar", { name: "Selection" }));
  expect(Math.abs(place.x + place.width / 2 - sheet.x - 400)).toBeLessThan(5);
  expect(place.y - sheet.y - 250).toBeGreaterThan(10);
  expect(place.y - sheet.y - 250).toBeLessThan(60);
  const [{ width, height }] = await savedObjects(page);
  expect(Math.abs(width - 200)).toBeLessThan(5);
  expect(Math.abs(height - 100)).toBeLessThan(5);

  await page.reload();
  await resume(page);
  await expect
    .poll(async () => (await box(undo)).height / before.height)
    .toBeCloseTo(1.5);
});

test("menus open and sheets move under a pointer on a larger interface", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const canvas = await openDrawing(page);
  await enlarge(page);
  const sheet = await box(canvas);
  // Not the mouse: a driven Firefox says it leaves, 100 ms after each move.
  await pointer(canvas, "pointermove", 90, 60, { pointerType: "mouse" });
  await page.keyboard.press("/");
  const menu = page.getByRole("dialog", { name: "Insert" });
  const opened = await box(menu);
  expect(Math.abs(opened.x - sheet.x - 90)).toBeLessThan(3);
  expect(Math.abs(opened.y - sheet.y - 60)).toBeLessThan(3);
  await page.keyboard.press("Escape");

  // From the dock, it opens above its button.
  const add = page.getByRole("button", { name: /^Insert menu/ });
  await add.click();
  const above = await box(menu);
  const from = await box(add);
  expect(Math.abs(above.x + above.width - from.x - from.width)).toBeLessThan(3);
  expect(from.y - above.y - above.height).toBeGreaterThan(0);
  await page.keyboard.press("Escape");

  await page.keyboard.press("n");
  await page.mouse.click(sheet.x + 90, sheet.y + 200);
  const note = page.getByRole("form", { name: "Edit sheet note" });
  const editor = await box(note);
  expect(Math.abs(editor.x - sheet.x - 90)).toBeLessThan(60);
  expect(Math.abs(editor.y - sheet.y - 200)).toBeLessThan(80);
  await page.keyboard.press("Escape");

  await button(page, "New sheet").click();
  await expect(button(page, "Sheets 2 / 2")).toBeVisible();
  const actions = button(page, "Actions for Sheet 1");
  await actions.click();
  const rename = await box(button(page, "Rename sheet"));
  const dots = await box(actions);
  expect(Math.abs(rename.x + rename.width - dots.x - dots.width)).toBeLessThan(
    20,
  );
  expect(rename.y - dots.y - dots.height).toBeLessThan(30);
  await page.keyboard.press("Escape");

  const grip = await box(button(page, "Reorder Sheet 2"));
  const first = await box(page.locator(".sheet-row").first());
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2, first.y + 8, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(() =>
      page.locator(".sheet-list-item > span:last-child").allTextContents(),
    )
    .toEqual(["Sheet 2", "Sheet 1"]);
});

test("a signature is drawn under the pen on a larger interface", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDrawing(page);
  await enlarge(page, "125 %");
  await insert(page, "Signature");
  const pad = page.getByRole("dialog").locator("svg[viewBox='0 0 360 140']");
  const { x, y, width, height } = await box(pad);
  await page.mouse.move(x + width * 0.25, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.75, y + height / 2, { steps: 6 });
  await page.mouse.up();
  const ink = await box(pad.locator("path").first());
  expect(Math.abs(ink.x - x - width * 0.25)).toBeLessThan(8);
  expect(Math.abs(ink.x + ink.width - x - width * 0.75)).toBeLessThan(12);
});
