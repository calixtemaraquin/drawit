import { expect, test } from "@playwright/test";
import { openAtActualSize, savedObjects } from "./drawing.mjs";

// Bounds of the selection frame (#526fde) that Fabric draws with the objects.
function selectionFrame(canvas) {
  return canvas.evaluate((element) => {
    const { data, width, height } = element
      .getContext("2d")
      .getImageData(0, 0, element.width, element.height);
    const frame = { left: Infinity, top: Infinity, right: -1, bottom: -1 };
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (
          Math.abs(data[i] - 0x52) < 16 &&
          Math.abs(data[i + 1] - 0x6f) < 16 &&
          Math.abs(data[i + 2] - 0xde) < 16 &&
          data[i + 3] > 200
        ) {
          frame.left = Math.min(frame.left, x);
          frame.top = Math.min(frame.top, y);
          frame.right = Math.max(frame.right, x);
          frame.bottom = Math.max(frame.bottom, y);
        }
      }
    const scale = element.width / element.getBoundingClientRect().width;
    return Object.fromEntries(
      Object.entries(frame).map(([side, value]) => [side, value / scale]),
    );
  });
}

test("a text corner changes its font size, as in Canva, instead of stretching it", async ({
  page,
}) => {
  const canvas = await openAtActualSize(page);
  const box = await canvas.boundingBox();
  await page.keyboard.press("t");
  await page.mouse.click(box.x + 300, box.y + 300);
  await page.keyboard.type("Hello");
  await page.keyboard.press("Escape");
  // The frame appears on the next canvas render, which can lag under load.
  let frame;
  await expect
    .poll(
      async () =>
        (frame = await selectionFrame(page.locator("canvas.lower-canvas")))
          .right,
    )
    .toBeGreaterThan(300);
  const corner = { x: box.x + frame.right - 4, y: box.y + frame.bottom - 4 };
  await page.mouse.move(corner.x, corner.y);
  await page.mouse.down();
  await page.mouse.move(
    corner.x + (frame.right - 300),
    corner.y + (frame.bottom - 300),
    { steps: 8 },
  );
  await page.mouse.up();
  const [text] = (await savedObjects(page)).filter(
    ({ type }) => type === "IText",
  );
  expect(text.text).toBe("Hello");
  expect(text.scaleX).toBe(1);
  expect(text.scaleY).toBe(1);
  expect(text.fontSize).toBeGreaterThan(54);
});
