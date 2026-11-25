import { expect, test } from "@playwright/test";
import {
  openAtActualSize,
  openDrawing,
  pointer,
  savedObjects,
} from "./drawing.mjs";

for (const [button, bit] of [
  [5, 32],
  [2, 2],
]) {
  test(`pen eraser bit ${bit} applies one gesture and restores the chosen tool`, async ({
    page,
  }) => {
    const canvas = await openDrawing(page);
    const mouse = { pointerType: "mouse" };
    await pointer(canvas, "pointerdown", 75, 120, mouse);
    await pointer(canvas, "pointermove", 160, 120, mouse);
    await pointer(canvas, "pointerup", 230, 120, mouse);
    const highlighter = page.getByRole("button", { name: "Highlighter (M)" });
    await highlighter.click();
    const pen = { pointerType: "pen", pointerId: 8 };
    await pointer(canvas, "pointerdown", 145, 95, {
      ...pen,
      button,
      buttons: bit,
    });
    await pointer(canvas, "pointermove", 145, 125, { ...pen, buttons: bit });
    if (bit === 2)
      await pointer(canvas, "pointermove", 145, 150, { ...pen, buttons: 1 });
    await pointer(canvas, "pointerup", 145, 155, { ...pen, button });
    await expect(highlighter).toHaveAttribute("aria-pressed", "true");
    await pointer(canvas, "pointerdown", 75, 180, pen);
    await pointer(canvas, "pointermove", 160, 180, pen);
    await pointer(canvas, "pointerup", 230, 180, pen);

    const objects = await savedObjects(page);
    expect(objects.map((object) => object.label)).toEqual([
      "Pencil stroke",
      "Highlighter stroke",
    ]);
    expect(objects[0].clipPath?.inverted).toBe(true);
    expect(objects[1].clipPath).toBeUndefined();
  });
}

async function line(canvas, x, y, endX, endY) {
  const mouse = { pointerType: "mouse" };
  await pointer(canvas, "pointerdown", x, y, mouse);
  for (let i = 1; i < 8; i++)
    await pointer(
      canvas,
      "pointermove",
      x + ((endX - x) * i) / 8,
      y + ((endY - y) * i) / 8,
      mouse,
    );
  await pointer(canvas, "pointerup", endX, endY, mouse);
}

async function eraserSettings(page) {
  await page.getByRole("button", { name: "Eraser (E)", exact: true }).click();
  await page.getByRole("button", { name: "Show tool settings" }).click();
  return page.getByRole("group", { name: "Eraser mode" });
}

test("whole stroke erases only touched ink and undoes multiple removals together", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await line(canvas, 60, 110, 245, 110);
  await line(canvas, 60, 160, 245, 160);
  await page
    .getByRole("button", { name: "Rectangle (R)", exact: true })
    .click();
  await line(canvas, 330, 95, 485, 185);
  const settings = await eraserSettings(page);
  const whole = settings.getByRole("button", { name: "Whole stroke" });
  await whole.click();
  await expect(whole).toHaveAttribute("aria-pressed", "true");
  await line(canvas, 140, 80, 140, 190);
  await line(canvas, 410, 138, 415, 142);

  expect((await savedObjects(page)).map((object) => object.type)).toEqual([
    "Rect",
  ]);
  await page.getByRole("button", { name: "Resume drawing" }).click();
  const redo = page.getByRole("button", { name: /^Redo/ });
  await page.keyboard.press("Control+z");
  await expect(redo).toBeEnabled();
  const restored = await savedObjects(page);
  expect(restored.map((object) => object.type)).toEqual([
    "Path",
    "Path",
    "Rect",
  ]);
  await page.getByRole("button", { name: "Resume drawing" }).click();
  await page.keyboard.press("Control+Shift+z");
  await expect(redo).toBeDisabled();
  expect((await savedObjects(page)).map((object) => object.type)).toEqual([
    "Rect",
  ]);
});

test("partial erasing feathers a thin stroke and stores a portable mask", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  await line(canvas, 60, 120, 245, 120);
  const readAlpha = () =>
    page.locator("canvas.lower-canvas").evaluate(async (element) => {
      await new Promise(requestAnimationFrame);
      const scale = element.width / element.getBoundingClientRect().width;
      const ctx = element.getContext("2d");
      return Array.from({ length: 65 }, (_, i) => {
        const pixels = ctx.getImageData(
          Math.round((113 + i) * scale),
          Math.round(118 * scale),
          1,
          Math.ceil(5 * scale),
        ).data;
        let opacity = 0;
        for (let j = 3; j < pixels.length; j += 4)
          opacity = Math.max(opacity, pixels[j]);
        return opacity;
      });
    });
  const before = await readAlpha();
  expect(before[32]).toBeGreaterThan(220);
  const settings = await eraserSettings(page);
  await expect(
    settings.getByRole("button", { name: "Partial" }),
  ).toHaveAttribute("aria-pressed", "true");
  await line(canvas, 145, 80, 145, 158);
  await expect.poll(async () => (await readAlpha())[32]).toBe(0);
  const after = await readAlpha();
  expect(
    after.some((alpha, i) => before[i] > 220 && alpha > 25 && alpha < 190),
  ).toBe(true);
  const objects = await savedObjects(page);
  expect(objects).toHaveLength(1);
  expect(objects[0].clipPath).toMatchObject({
    type: "Path",
    inverted: true,
    softEraser: true,
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Resume drawing" }).click();
  const reopened = await savedObjects(page);
  expect(reopened[0].clipPath).toMatchObject({
    type: "Path",
    inverted: true,
    softEraser: true,
  });
});
