import { test, expect } from "@playwright/test";
import { downloadDrawing, more, openDrawing, pointer } from "./drawing.mjs";

const controls = (page) =>
  page.getByRole("button", { name: "Presentation controls", exact: true });
const surface = (page) => page.locator(".presentation-pointer");
const seen = (page) =>
  surface(page).evaluate((c) => {
    const ctx = c.getContext("2d");
    return ctx
      .getImageData(0, 0, c.width, c.height)
      .data.some((v, i) => i % 4 === 3 && v > 20);
  });
async function stroke(canvas, kind) {
  const props = { pointerType: kind };
  await pointer(canvas, "pointerdown", 90, 180, props);
  await pointer(canvas, "pointermove", 190, 200, props);
  await pointer(canvas, "pointerup", 290, 210, props);
}
async function replayImage(page) {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("button", { name: "Sheet replay and video" }).click();
  const slider = page.getByLabel("Replay position");
  await expect(slider).toBeEnabled();
  await slider.press("End");
  const pixels = await page
    .locator(".replay-screen canvas")
    .evaluate((c) => c.toDataURL());
  await page.keyboard.press("Escape");
  return pixels;
}
test("navigates a read-only presentation by key and swipe, and returns to the original sheet", async ({
  page,
}) => {
  await openDrawing(page);
  await page.keyboard.press("Control+Enter");
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
  await page.keyboard.press("p");
  const dialog = page.getByRole("dialog", {
    name: "Presentation",
    exact: true,
  });
  await expect(dialog.getByRole("img", { name: "Sheet 2" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.getByRole("img", { name: "Sheet 1" })).toBeVisible();
  await page.keyboard.press("PageDown");
  await expect(dialog.getByRole("img", { name: "Sheet 2" })).toBeVisible();
  await page.keyboard.press("PageUp");
  const overlay = surface(page);
  await pointer(overlay, "pointerdown", 320, 150);
  await pointer(overlay, "pointermove", 230, 160);
  await pointer(overlay, "pointerup", 160, 160);
  await expect(dialog.getByRole("img", { name: "Sheet 2" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("img", { name: "Sheet 2" })).toBeVisible();
  await controls(page).click();
  await page.getByRole("button", { name: "Previous slide" }).click();
  await expect(dialog.getByRole("img", { name: "Sheet 1" })).toBeVisible();
  await page.getByRole("button", { name: "Exit presentation" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Sheets 2 / 2" }),
  ).toBeVisible();
});

test("keeps temporary ink out of history, the saved book, replay and exported pixels", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const canvas = await openDrawing(page);
  await stroke(canvas, "pen");
  const book = await downloadDrawing(page, /Editable Drawit book/);
  const png = await downloadDrawing(page, "Current sheet as PNG");
  const beforeReplay = await replayImage(page);
  await more(page, /Start presentation/);
  const overlay = surface(page);
  await expect(overlay).toHaveAttribute("data-tool", "laser");
  await pointer(overlay, "pointermove", 140, 150, { pointerType: "pen" });
  await expect.poll(() => seen(page)).toBe(true);
  await page.keyboard.press("n");
  await expect(overlay).toHaveAttribute("data-tool", "ink");
  await expect.poll(() => seen(page)).toBe(false);
  await controls(page).click();
  const lifetime = page.getByRole("combobox", { name: "Ink lifetime" });
  await expect(lifetime).toHaveValue("2");
  await lifetime.selectOption("1");
  await controls(page).click();
  await stroke(overlay, "pen");
  await expect.poll(() => seen(page)).toBe(true);
  await expect.poll(() => seen(page), { timeout: 3000 }).toBe(false);
  await stroke(overlay, "mouse");
  await expect.poll(() => seen(page)).toBe(true);
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Delete");
  await page.keyboard.press("Escape");
  await expect(overlay).toHaveCount(0);
  expect(await downloadDrawing(page, /Editable Drawit book/)).toEqual(book);
  expect(await downloadDrawing(page, "Current sheet as PNG")).toEqual(png);
  expect(await replayImage(page)).toBe(beforeReplay);
  await page.keyboard.press("Control+z");
  const empty = JSON.parse(await downloadDrawing(page, /Editable Drawit book/));
  expect(empty.pages[0].json.objects).toEqual([]);
});

test("honors custom presentation and pointer shortcuts", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "drawit.shortcuts",
      JSON.stringify({
        presentation: "J",
        "presentation-ink": "U",
        "presentation-laser": "Y",
      }),
    ),
  );
  await openDrawing(page);
  await page.keyboard.press("p");
  await expect(surface(page)).toHaveCount(0);
  await page.keyboard.press("j");
  await expect(surface(page)).toHaveAttribute("data-tool", "laser");
  await page.keyboard.press("u");
  await expect(surface(page)).toHaveAttribute("data-tool", "ink");
  await page.keyboard.press("y");
  await expect(surface(page)).toHaveAttribute("data-tool", "laser");
  await page.keyboard.press("Escape");
  await expect(surface(page)).toHaveCount(0);
});

test("defers a first-save permission prompt until presentation exits", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.promptStates = [];
    const check = new Promise((resolve) => {
      window.finishStorageCheck = () => resolve(false);
    });
    Object.defineProperty(navigator, "storage", {
      value: {
        persisted: () => {
          window.checkStarted = true;
          return check;
        },
        persist: async () => {
          window.promptStates.push(
            !!document.querySelector(".presentation[open]") ||
              !!document.fullscreenElement,
          );
          return true;
        },
      },
    });
  });
  const canvas = await openDrawing(page);
  await stroke(canvas, "mouse");
  await expect
    .poll(() => page.evaluate(() => !!window.checkStarted))
    .toBe(true);
  await page.keyboard.press("p");
  await expect(surface(page)).toBeVisible();
  await page.evaluate(async () => {
    window.finishStorageCheck();
    await new Promise(requestAnimationFrame);
  });
  expect(await page.evaluate(() => window.promptStates)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => page.evaluate(() => window.promptStates))
    .toEqual([false]);
});

test("shows the whole sheet on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openDrawing(page);
  await more(page, /^Start presentation/);
  const sheet = page.locator(".presentation-sheet canvas");
  await expect(sheet).toBeVisible();
  // Read together: going full screen can still change the window.
  const [box, screen] = await sheet.evaluate((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [
      [x, y, width, height],
      [0, 0, innerWidth, innerHeight],
    ];
  });
  expect(box).toEqual(screen);
});
