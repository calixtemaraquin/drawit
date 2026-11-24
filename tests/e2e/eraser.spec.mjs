import { expect, test } from "@playwright/test";
import { openDrawing, pointer, savedObjects } from "./drawing.mjs";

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
