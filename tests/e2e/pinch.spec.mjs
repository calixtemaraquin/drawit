import { expect, test } from "@playwright/test";
import {
  openDrawing,
  pointer,
  previewIsBlank,
  savedObjects,
} from "./drawing.mjs";

test("two fingers zoom and pan without committing either touch as ink", async ({
  page,
}) => {
  const canvas = await openDrawing(page);
  await page.getByRole("button", { name: "Toggle grid" }).click();
  const second = { pointerId: 2, isPrimary: false };
  await pointer(canvas, "pointerdown", 100, 120);
  await pointer(canvas, "pointermove", 120, 120);
  await expect.poll(() => previewIsBlank(canvas)).toBe(false);
  await pointer(canvas, "pointerdown", 220, 120, second);
  await pointer(canvas, "pointermove", 100, 150);
  await pointer(canvas, "pointermove", 300, 150, second);
  await expect(page.locator(".zoom-value")).toHaveText("200 %");
  await expect
    .poll(async () => {
      const position = await page
        .locator(".paper-grid")
        .evaluate((element) => element.style.backgroundPosition);
      return position.split(" ").map(Number.parseFloat).map(Math.round);
    })
    .toEqual([-140, -90]);
  await pointer(canvas, "pointerup", 300, 150, second);
  await pointer(canvas, "pointermove", 180, 230);
  await pointer(canvas, "pointerup", 180, 230);
  await expect.poll(() => previewIsBlank(canvas)).toBe(true);
  expect(await savedObjects(page)).toEqual([]);

  await page.getByRole("button", { name: "Resume drawing" }).click();
  await pointer(canvas, "pointerdown", 100, 110);
  await pointer(canvas, "pointermove", 140, 150);
  await pointer(canvas, "pointerup", 160, 170);
  expect(await savedObjects(page)).toHaveLength(1);
});
